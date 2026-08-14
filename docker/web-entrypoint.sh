#!/bin/sh
# Regenerates config.json from environment variables at container start, so the
# same image can be promoted from staging to production without a rebuild.
set -eu

CONFIG_PATH=/usr/share/nginx/html/config.json

API_BASE_URL="${API_BASE_URL:-/api/v1}"
ICON_BASE_URL="${ICON_BASE_URL:-https://wow.zamimg.com/images/wow/icons/large}"
MODEL_VIEWER_ENABLED="${MODEL_VIEWER_ENABLED:-true}"
MODEL_VIEWER_SCRIPT_URL="${MODEL_VIEWER_SCRIPT_URL:-/modelviewer/live/viewer/viewer.min.js}"
MODEL_VIEWER_CONTENT_PATH="${MODEL_VIEWER_CONTENT_PATH:-/modelviewer/live/}"
MODEL_VIEWER_WOTLK_DISPLAY_ID_API="${MODEL_VIEWER_WOTLK_DISPLAY_ID_API:-/api/v1/game/model-viewer/display-id}"
MODEL_VIEWER_JQUERY_URL="${MODEL_VIEWER_JQUERY_URL:-https://code.jquery.com/jquery-3.7.1.min.js}"

cat > "$CONFIG_PATH" <<JSON
{
  "apiBaseUrl": "${API_BASE_URL}",
  "iconBaseUrl": "${ICON_BASE_URL}",
  "modelViewer": {
    "enabled": ${MODEL_VIEWER_ENABLED},
    "scriptUrl": "${MODEL_VIEWER_SCRIPT_URL}",
    "contentPath": "${MODEL_VIEWER_CONTENT_PATH}",
    "wotlkDisplayIdApi": "${MODEL_VIEWER_WOTLK_DISPLAY_ID_API}",
    "jqueryUrl": "${MODEL_VIEWER_JQUERY_URL}"
  }
}
JSON

echo "[warmains] runtime config written to ${CONFIG_PATH}"
