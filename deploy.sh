#!/bin/bash
# Deploy script for Steam Deck Eye Timer Decky Plugin
# Usage: ./deploy.sh [OPTIONS] [DECK_IP]

PLUGIN_NAME="sd_eye_timer"
DEFAULT_USER="deck"
DEFAULT_IP="10.3.1.164"
ENV_DECK_IP="${DECK_IP}"

SSH_HOST=""
DECK_USER=""
DECK_IP=""

usage() {
    echo "=== Steam Deck Eye Timer Deployment Script ==="
    echo "Usage: $0 [OPTIONS] [DECK_IP]"
    echo ""
    echo "Options:"
    echo "  -h, --host HOST   Specify SSH host alias from ~/.ssh/config"
    echo "  -u, --user USER   Specify SSH username (default: deck)"
    echo "  -i, --ip IP       Specify Steam Deck IP address"
    echo "  -?, --help        Display this help message"
    echo ""
    echo "Examples:"
    echo "  $0 -h steamdeck"
    echo "  $0 -u customuser 192.168.1.150"
    echo "  $0 192.168.1.150"
    exit 0
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        -h|--host)
            if [ -z "$2" ] || [[ "$2" == -* ]]; then
                echo "Error: Option $1 requires an SSH host argument."
                exit 1
            fi
            SSH_HOST="$2"
            shift 2
            ;;
        -u|--user)
            if [ -z "$2" ] || [[ "$2" == -* ]]; then
                echo "Error: Option $1 requires a user argument."
                exit 1
            fi
            DECK_USER="$2"
            shift 2
            ;;
        -i|--ip)
            if [ -z "$2" ] || [[ "$2" == -* ]]; then
                echo "Error: Option $1 requires an IP argument."
                exit 1
            fi
            DECK_IP="$2"
            shift 2
            ;;
        -\?|--help)
            usage
            ;;
        -*)
            echo "Unknown option: $1"
            usage
            exit 1
            ;;
        *)
            if [ -z "$DECK_IP" ] && [ -z "$SSH_HOST" ]; then
                DECK_IP="$1"
            fi
            shift
            ;;
    esac
done

if [ -n "$SSH_HOST" ]; then
    if [ -n "$DECK_USER" ]; then
        SSH_TARGET="${DECK_USER}@${SSH_HOST}"
    else
        SSH_TARGET="${SSH_HOST}"
    fi
else
    DECK_USER="${DECK_USER:-${DEFAULT_USER}}"
    DECK_IP="${DECK_IP:-${ENV_DECK_IP:-${DEFAULT_IP}}}"
    SSH_TARGET="${DECK_USER}@${DECK_IP}"
fi

PLUGIN_PATH="/home/deck/homebrew/plugins/${PLUGIN_NAME}"
TMP_PATH="/home/deck/tmp/${PLUGIN_NAME}"

SSH_OPTS="-o ControlMaster=auto -o ControlPath=/tmp/ssh_sdeyetimer_%h -o ControlPersist=60"

echo "=== Steam Deck Eye Timer Deployment Script ==="
echo "Target: ${SSH_TARGET}"
echo ""

echo "Connecting to Deck..."
ssh $SSH_OPTS ${SSH_TARGET} "echo Connected"
if [ $? -ne 0 ]; then
    echo "SSH connection failed!"
    exit 1
fi

echo "Building plugin..."
# Check for pnpm, npm, or fallback to direct rollup
if command -v pnpm &> /dev/null; then
    pnpm run build
elif command -v npm &> /dev/null; then
    npm run build
else
    npx rollup -c && node scripts/copy-assets.js
fi

if [ $? -ne 0 ]; then
    echo "Build failed!"
    exit 1
fi

echo "Preparing temporary directory on Deck..."
ssh $SSH_OPTS ${SSH_TARGET} "mkdir -p ${TMP_PATH}"

echo "Copying files to temporary directory..."
rsync -avz --delete \
    -e "ssh $SSH_OPTS" \
    --exclude 'node_modules' \
    --exclude '.git' \
    --exclude 'out' \
    --exclude '.vscode' \
    --exclude '*.log' \
    ./ ${SSH_TARGET}:${TMP_PATH}/

if [ $? -ne 0 ]; then
    echo "File transfer failed!"
    exit 1
fi

echo "Installing plugin..."
ssh $SSH_OPTS -t ${SSH_TARGET} "
  sudo bash -c '
    mkdir -p ${PLUGIN_PATH} &&
    rsync -av --delete ${TMP_PATH}/ ${PLUGIN_PATH}/ &&
    chmod -R 755 ${PLUGIN_PATH} &&
    chown -R root:root ${PLUGIN_PATH} &&
    systemctl restart plugin_loader
  ' &&
  rm -rf ${TMP_PATH}
"

ssh -O exit -o ControlPath=/tmp/ssh_sdeyetimer_%h ${SSH_TARGET} 2>/dev/null

echo ""
echo "Steam Deck Eye Timer deployment complete."
