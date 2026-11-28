// Quass : petit serveur pour jouer en réseau sur les iPad.
// Mode local (programme lancé sur le PC ou le Mac) : une seule partie, sans internet.
// Mode en ligne (variable d'environnement PORT, ex. Render) : plusieurs parties, chacune avec un code à 4 chiffres.
package main

import (
	"crypto/sha1"
	"embed"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"math/rand"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"runtime"
	"sort"
	"strings"
	"sync"
	"time"
)

//go:embed web
var webFS embed.FS

type client struct {
	ch   chan []byte
	role string
	id   string
}

type hub struct {
	mu        sync.Mutex
	clients   map[*client]bool
	players   map[string]string // id -> nom
	avatars   map[string]string
	locked    bool
	order     []string
	lastState []byte
	seq       int
	token     string
	used      time.Time
	blobs     map[string]string
}

func newHub() *hub {
	return &hub{clients: map[*client]bool{}, players: map[string]string{}, avatars: map[string]string{}, used: time.Now()}
}

var (
	online  = os.Getenv("PORT") != ""
	local   = newHub()
	roomsMu sync.Mutex
	rooms   = map[string]*hub{}
)

// hubFor renvoie la partie visée par la requête (?room=1234), ou nil.
func hubFor(r *http.Request) *hub {
	if !online {
		return local
	}
	roomsMu.Lock()
	defer roomsMu.Unlock()
	h := rooms[strings.TrimSpace(r.URL.Query().Get("room"))]
	if h != nil {
		h.used = time.Now()
	}
	return h
}

// isHost vérifie le jeton secret de l'écran professeur.
func isHost(h *hub, r *http.Request) bool {
	return !online || (h.token != "" && r.URL.Query().Get("token") == h.token)
}

func newRoom(w http.ResponseWriter, r *http.Request) {
	if !online {
		writeJSON(w, map[string]string{"room": "", "token": ""})
		return
	}
	roomsMu.Lock()
	for code, h := range rooms { // ménage : parties inactives depuis 4 h
		if time.Since(h.used) > 4*time.Hour {
			delete(rooms, code)
		}
	}
	code := ""
	for i := 0; i < 1000; i++ {
		c := fmt.Sprintf("%04d", 1000+rand.Intn(9000))
		if rooms[c] == nil {
			code = c
			break
		}
	}
	if code == "" {
		roomsMu.Unlock()
		http.Error(w, "full", 503)
		return
	}
	h := newHub()
	h.token = fmt.Sprintf("%x%x", rand.Int63(), time.Now().UnixNano())
	rooms[code] = h
	roomsMu.Unlock()
	writeJSON(w, map[string]string{"room": code, "token": h.token})
}

// withHub : trouve la partie et vérifie, si besoin, que l'appel vient de l'écran professeur.
func withHub(hostOnly bool, f func(h *hub, w http.ResponseWriter, r *http.Request)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		h := hubFor(r)
		if h == nil {
			if strings.HasPrefix(r.URL.Path, "/api/events") {
				http.Error(w, "room", 404)
				return
			}
			writeJSON(w, map[string]string{"error": "room"})
			return
		}
		if hostOnly && !isHost(h, r) {
			http.Error(w, "forbidden", 403)
			return
		}
		f(h, w, r)
	}
}

func (h *hub) send(role string, msg []byte) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for c := range h.clients {
		if role == "" || c.role == role {
			select {
			case c.ch <- msg:
			default:
			}
		}
	}
}

func event(kind string, data any) []byte {
	b, _ := json.Marshal(map[string]any{"type": kind, "data": data})
	return b
}

func (h *hub) playerList() []map[string]string {
	out := []map[string]string{}
	for _, id := range h.order {
		if n, ok := h.players[id]; ok {
			out = append(out, map[string]string{"id": id, "name": n, "avatar": h.avatars[id]})
		}
	}
	return out
}

func sse(H *hub, w http.ResponseWriter, r *http.Request) {
	fl, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "stream", 500)
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("X-Accel-Buffering", "no")
	c := &client{ch: make(chan []byte, 64), role: r.URL.Query().Get("role"), id: r.URL.Query().Get("id")}
	if c.role == "host" && !isHost(H, r) {
		http.Error(w, "forbidden", 403)
		return
	}
	H.mu.Lock()
	H.clients[c] = true
	first := [][]byte{}
	if c.role == "host" {
		first = append(first, event("players", H.playerList()), event("lock", H.locked))
	} else if H.lastState != nil {
		first = append(first, H.lastState)
	}
	H.mu.Unlock()
	defer func() { H.mu.Lock(); delete(H.clients, c); H.mu.Unlock() }()
	fmt.Fprint(w, "retry: 1500\n\n")
	for _, m := range first {
		fmt.Fprintf(w, "data: %s\n\n", m)
	}
	fl.Flush()
	tick := time.NewTicker(15 * time.Second)
	defer tick.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case m := <-c.ch:
			fmt.Fprintf(w, "data: %s\n\n", m)
			fl.Flush()
		case <-tick.C:
			fmt.Fprint(w, ": ping\n\n")
			fl.Flush()
		}
	}
}

func readJSON(r *http.Request, v any) error {
	b, err := io.ReadAll(io.LimitReader(r.Body, 50<<20))
	if err != nil {
		return err
	}
	return json.Unmarshal(b, v)
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}

func join(H *hub, w http.ResponseWriter, r *http.Request) {
	var in struct{ Name, ID, Avatar string }
	if readJSON(r, &in) != nil {
		http.Error(w, "bad", 400)
		return
	}
	name := strings.TrimSpace(in.Name)
	if len([]rune(name)) > 20 {
		name = string([]rune(name)[:20])
	}
	H.mu.Lock()
	if in.ID != "" {
		if n, ok := H.players[in.ID]; ok { // reconnexion
			av := H.avatars[in.ID]
			H.mu.Unlock()
			writeJSON(w, map[string]string{"id": in.ID, "name": n, "avatar": av})
			return
		}
		if name == "" {
			H.mu.Unlock()
			writeJSON(w, map[string]string{"error": "gone"})
			return
		}
	}
	if H.locked {
		H.mu.Unlock()
		writeJSON(w, map[string]string{"error": "Les inscriptions sont fermées. Demande à ton professeur."})
		return
	}
	avatar := in.Avatar
	if len([]rune(avatar)) > 8 || avatar == "" {
		avatar = "🙂"
	}
	if name == "" {
		H.mu.Unlock()
		writeJSON(w, map[string]string{"error": "Écris ton prénom."})
		return
	}
	for _, n := range H.players {
		if strings.EqualFold(n, name) {
			H.mu.Unlock()
			writeJSON(w, map[string]string{"error": "Ce prénom est déjà pris. Ajoute l'initiale de ton nom."})
			return
		}
	}
	H.seq++
	id := fmt.Sprintf("p%d%d", time.Now().UnixNano()%100000, H.seq)
	H.players[id] = name
	H.avatars[id] = avatar
	H.order = append(H.order, id)
	list := H.playerList()
	H.mu.Unlock()
	H.send("host", event("players", list))
	writeJSON(w, map[string]string{"id": id, "name": name, "avatar": avatar})
}

func lock(H *hub, w http.ResponseWriter, r *http.Request) {
	var in struct{ Locked bool }
	readJSON(r, &in)
	H.mu.Lock()
	H.locked = in.Locked
	H.mu.Unlock()
	H.send("host", event("lock", in.Locked))
	writeJSON(w, map[string]bool{"ok": true})
}

func kick(H *hub, w http.ResponseWriter, r *http.Request) {
	var in struct{ ID string }
	readJSON(r, &in)
	H.mu.Lock()
	if in.ID == "*" {
		H.players = map[string]string{}
		H.avatars = map[string]string{}
		H.order = nil
		H.lastState = nil
	} else {
		delete(H.players, in.ID)
		delete(H.avatars, in.ID)
	}
	list := H.playerList()
	H.mu.Unlock()
	H.send("host", event("players", list))
	H.send("player", event("kicked", in.ID))
	writeJSON(w, map[string]bool{"ok": true})
}

func state(H *hub, w http.ResponseWriter, r *http.Request) {
	var st map[string]any
	if readJSON(r, &st) != nil {
		http.Error(w, "bad", 400)
		return
	}
	// Les images (data:...) sont gardées par le serveur et envoyées une seule fois par iPad (cache).
	if q, ok := st["q"].(map[string]any); ok {
		if img, ok := q["img"].(string); ok && strings.HasPrefix(img, "data:") {
			sum := sha1.Sum([]byte(img))
			key := hex.EncodeToString(sum[:8])
			H.mu.Lock()
			if H.blobs == nil {
				H.blobs = map[string]string{}
			}
			H.blobs[key] = img
			H.mu.Unlock()
			q["img"] = "/api/img?room=" + url.QueryEscape(r.URL.Query().Get("room")) + "&h=" + key
		}
	}
	m := event("state", st)
	H.mu.Lock()
	H.lastState = m
	H.mu.Unlock()
	H.send("player", m)
	writeJSON(w, map[string]bool{"ok": true})
}

func img(H *hub, w http.ResponseWriter, r *http.Request) {
	H.mu.Lock()
	d := H.blobs[r.URL.Query().Get("h")]
	H.mu.Unlock()
	i := strings.Index(d, ";base64,")
	if i < 0 {
		http.NotFound(w, r)
		return
	}
	b, err := base64.StdEncoding.DecodeString(d[i+8:])
	if err != nil {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", strings.TrimPrefix(d[:i], "data:"))
	w.Header().Set("Cache-Control", "public, max-age=86400")
	w.Write(b)
}

func answer(H *hub, w http.ResponseWriter, r *http.Request) {
	var in map[string]any
	if readJSON(r, &in) != nil {
		http.Error(w, "bad", 400)
		return
	}
	H.send("host", event("answer", in))
	writeJSON(w, map[string]bool{"ok": true})
}

func lanIPs() []string {
	var out []string
	ifs, _ := net.Interfaces()
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, _ := i.Addrs()
		for _, a := range addrs {
			if ipn, ok := a.(*net.IPNet); ok && ipn.IP.To4() != nil && !ipn.IP.IsLinkLocalUnicast() {
				out = append(out, ipn.IP.String())
			}
		}
	}
	sort.SliceStable(out, func(a, b int) bool { return rank(out[a]) < rank(out[b]) })
	return out
}
func rank(ip string) int {
	switch {
	case strings.HasPrefix(ip, "192.168."):
		return 0
	case strings.HasPrefix(ip, "10."):
		return 1
	case strings.HasPrefix(ip, "172."):
		return 2
	}
	return 3
}

func openBrowser(url string) {
	switch runtime.GOOS {
	case "windows":
		exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
	case "darwin":
		exec.Command("open", url).Start()
	default:
		exec.Command("xdg-open", url).Start()
	}
}

func main() {
	sub, _ := fs.Sub(webFS, "web")
	page := func(name string) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			b, err := fs.ReadFile(sub, name)
			if err != nil {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			w.Write(b)
		}
	}
	var port int
	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		page("eleve.html")(w, r)
	})
	mux.HandleFunc("/prof", page("prof.html"))
	mux.HandleFunc("/puissance4", page("puissance4.html"))
	mux.HandleFunc("/api/room", newRoom)
	mux.HandleFunc("/api/img", withHub(false, img))
	mux.HandleFunc("/api/check", withHub(false, func(h *hub, w http.ResponseWriter, r *http.Request) { writeJSON(w, map[string]bool{"ok": true}) }))
	mux.HandleFunc("/api/events", withHub(false, sse))
	mux.HandleFunc("/api/join", withHub(false, join))
	mux.HandleFunc("/api/answer", withHub(false, answer))
	mux.HandleFunc("/api/kick", withHub(true, kick))
	mux.HandleFunc("/api/lock", withHub(true, lock))
	mux.HandleFunc("/api/state", withHub(true, state))
	mux.HandleFunc("/api/info", func(w http.ResponseWriter, r *http.Request) {
		if online {
			writeJSON(w, map[string]any{"online": true, "ips": []string{}, "port": 0})
			return
		}
		writeJSON(w, map[string]any{"online": false, "ips": lanIPs(), "port": port})
	})
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("ok")) })
	if online {
		fmt.Println("Quass en ligne, port", os.Getenv("PORT"))
		if err := http.ListenAndServe(":"+os.Getenv("PORT"), mux); err != nil {
			fmt.Println(err)
			os.Exit(1)
		}
		return
	}
	var ln net.Listener
	var err error
	for _, p := range []int{8080, 8090, 8000, 3000, 5050} {
		ln, err = net.Listen("tcp", fmt.Sprintf(":%d", p))
		if err == nil {
			port = p
			break
		}
	}
	if ln == nil {
		fmt.Println("Impossible d'ouvrir un port réseau :", err)
		fmt.Println("Appuyez sur Entrée pour fermer.")
		fmt.Scanln()
		os.Exit(1)
	}
	fmt.Println("==============================================")
	fmt.Println("  QUASS - laissez cette fenêtre ouverte")
	fmt.Println("==============================================")
	fmt.Printf("\n  Écran professeur : http://localhost:%d/prof\n\n", port)
	fmt.Println("  Adresse à taper sur les iPad (Safari) :")
	for _, ip := range lanIPs() {
		fmt.Printf("     http://%s:%d\n", ip, port)
	}
	fmt.Printf("\n  Puissance 4 en duo sur les iPad : ajoutez /puissance4?mode=duo à l'adresse\n")
	fmt.Println("\n  Pour arrêter : fermez cette fenêtre.")
	go func() { time.Sleep(600 * time.Millisecond); openBrowser(fmt.Sprintf("http://localhost:%d/prof", port)) }()
	http.Serve(ln, mux)
}
