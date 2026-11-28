#!/bin/bash
cd "$(dirname "$0")/mac"
exec "./quass-$(uname -m)"
