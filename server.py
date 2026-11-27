"""Local server for ChillPix that serves static files and proxies AI image generation (Nano Banana + Pollinations)."""

import base64
import concurrent.futures
import http.server
import json
import os
import random
import socket
import threading
import urllib.error
import urllib.parse
import urllib.request

PORT = 8080
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(ROOT_DIR, ".env")

DEFAULT_INTERNET_TOPICS = [
    "siamese cat",
    "cherry blossom tree japan",
    "tropical coral reef fish",
    "mountain sunset lake reflection",
    "red panda tree",
    "aurora borealis night sky",
    "monarch butterfly flower",
    "colorful macarons dessert",
    "snowy owl portrait",
    "hot air balloons cappadocia",
    "sunflower field golden hour",
    "blue mosque istanbul sunset",
]
SKIP_TITLE_WORDS = ("map", "diagram", "flag", "coat_of_arms", "logo", "signature", "chart", "locator", "icon")
ALLOWED_PROXY_PREFIXES = ("https://upload.wikimedia.org/", "https://thumb.wikimedia.org/")
IMAGE_CACHE = {}
CACHE_LOCK = threading.Lock()
MAX_CACHE_ITEMS = 100

MODEL_CANDIDATES = {
    "nanobanana": [
        "gemini-nano-banana-2.1",
        "gemini-3.1-flash-image-preview",
        "gemini-3.1-flash-image",
        "gemini-2.5-flash-image",
    ],
    "nanobanana-pro": [
        "gemini-3-pro-image-preview",
        "gemini-3-pro-image",
        "gemini-nano-banana-2.1",
        "gemini-2.5-flash-image",
    ],
    "nanobanana-25": [
        "gemini-2.5-flash-image",
    ],
}


def load_api_key():
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if key:
        return key
    if os.path.exists(ENV_PATH):
        with open(ENV_PATH, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line.startswith("GEMINI_API_KEY="):
                    return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


def save_api_key(new_key):
    lines = []
    if os.path.exists(ENV_PATH):
        with open(ENV_PATH, "r", encoding="utf-8") as f:
            lines = [ln for ln in f.read().splitlines() if not ln.strip().startswith("GEMINI_API_KEY=")]
    if new_key:
        lines.append(f"GEMINI_API_KEY={new_key}")
    with open(ENV_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + ("\n" if lines else ""))


class ChromaHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def send_json(self, status, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/config":
            self.send_json(200, {"hasKey": bool(load_api_key())})
            return
        if parsed.path == "/api/internet-feed":
            self.handle_internet_feed(parsed.query)
            return
        if parsed.path == "/api/proxy-image":
            self.handle_proxy_image(parsed.query)
            return
        if parsed.path == "/api/generate":
            self.handle_generate(parsed.query)
            return
        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/config":
            length = int(self.headers.get("Content-Length", "0") or "0")
            raw = self.rfile.read(length) if length > 0 else b"{}"
            try:
                data = json.loads(raw.decode("utf-8"))
                key = str(data.get("apiKey", "")).strip()
                save_api_key(key)
                self.send_json(200, {"hasKey": bool(load_api_key())})
            except Exception as exc:
                self.send_json(400, {"error": str(exc)})
            return
        self.send_error(404, "Not found")

    def resolve_aspect_dims(self, prompt, aspect):
        a = (aspect or "auto").lower()
        if a == "auto":
            lp = prompt.lower()
            tall_words = ("standing", "tall", "tower", "rocket", "giraffe", "tree", "waterfall", "person", "praying", "portrait", "full body")
            wide_words = ("landscape", "skyline", "sunset", "beach", "mountain", "car", "train", "bridge", "panorama", "ocean", "horizon")
            if any(w in lp for w in tall_words):
                a = "portrait"
            elif any(w in lp for w in wide_words):
                a = "landscape"
            else:
                a = "square"
        if a == "portrait":
            return 448, 640, "vertical portrait composition"
        if a == "landscape":
            return 640, 448, "wide horizontal landscape composition"
        return 512, 512, "balanced composition"

    def handle_generate(self, query_str):
        params = urllib.parse.parse_qs(query_str)
        prompt = (params.get("prompt") or [""])[0].strip()
        seed = (params.get("seed") or ["42"])[0].strip()
        model_choice = (params.get("model") or ["nanobanana"])[0].strip()
        aspect = (params.get("aspect") or ["auto"])[0].strip()

        if not prompt:
            self.send_error(400, "Missing prompt")
            return

        w, h, comp_hint = self.resolve_aspect_dims(prompt, aspect)

        if model_choice in MODEL_CANDIDATES:
            api_key = load_api_key()
            if not api_key:
                self.send_text_error(400, "No Gemini/Nano Banana API key configured.")
                return
            img_bytes, ctype, err = self.generate_with_nano_banana(prompt, model_choice, api_key, comp_hint)
            if img_bytes:
                self.send_image(img_bytes, ctype)
                return
            self.send_text_error(502, f"Nano Banana generation failed: {err}")
            return

        # Free Pollinations fallback
        img_bytes, ctype, err = self.generate_with_pollinations(prompt, seed, w, h, comp_hint)
        if img_bytes:
            self.send_image(img_bytes, ctype)
            return
        self.send_text_error(502, f"Image generation failed: {err}")

    def send_image(self, data, ctype):
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def send_text_error(self, code, message):
        msg = message.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(msg)))
        self.end_headers()
        self.wfile.write(msg)

    def fetch_wikimedia_topic(self, topic, limit=4):
        query_url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(
            {
                "action": "query",
                "generator": "search",
                "gsrnamespace": 6,
                "gsrsearch": f"{topic} filetype:bitmap",
                "gsrlimit": limit,
                "prop": "imageinfo",
                "iiprop": "url|mime|size",
                "iiurlwidth": 640,
                "format": "json",
            }
        )
        req = urllib.request.Request(query_url, headers={"User-Agent": "ChillPix/1.0 (local color-by-number)"})
        with urllib.request.urlopen(req, timeout=12) as resp:
            data = json.loads(resp.read().decode("utf-8"))

        results = []
        pages = data.get("query", {}).get("pages", {})
        for page in pages.values():
            raw_title = page.get("title", "")
            lower_title = raw_title.lower()
            if any(bad in lower_title for bad in SKIP_TITLE_WORDS):
                continue
            info = (page.get("imageinfo") or [{}])[0]
            mime = info.get("mime", "")
            if mime not in ("image/jpeg", "image/png"):
                continue
            img_url = info.get("thumburl") or info.get("url") or ""
            if not img_url.startswith(ALLOWED_PROXY_PREFIXES):
                continue
            clean_title = raw_title.replace("File:", "").rsplit(".", 1)[0].replace("_", " ").strip()
            results.append(
                {
                    "id": f"web_{abs(hash(img_url))}",
                    "title": clean_title[:42] or topic.title(),
                    "topic": topic,
                    "remoteUrl": img_url,
                    "imageUrl": "/api/proxy-image?url=" + urllib.parse.quote(img_url, safe=""),
                }
            )
        return results

    def normalize_internet_query(self, raw_q):
        q = raw_q.strip()
        lower = q.lower()
        for prefix in (
            "show me a picture of ",
            "show me pictures of ",
            "show me photos of ",
            "show me a ",
            "show me an ",
            "show me ",
            "show a picture of ",
            "show a ",
            "show an ",
            "show ",
            "find me a ",
            "find a ",
            "find ",
            "pictures of ",
            "photos of ",
            "picture of ",
            "photo of ",
        ):
            if lower.startswith(prefix):
                q = q[len(prefix) :].strip()
                lower = q.lower()
                break
        # Expand common shorthand like "siam cat" -> "siamese cat"
        q = q.replace("siam cat", "siamese cat").replace("Siam cat", "siamese cat")
        return q or raw_q.strip()

    def handle_internet_feed(self, query_str):
        params = urllib.parse.parse_qs(query_str)
        raw_q = (params.get("q") or [""])[0].strip()
        custom_q = self.normalize_internet_query(raw_q) if raw_q else ""
        topics_raw = (params.get("topics") or [""])[0].strip()
        count = min(16, max(4, int((params.get("count") or ["8"])[0] or "8")))

        if custom_q:
            topics = [custom_q]
            per_topic = min(12, count)
        else:
            topics = [t.strip() for t in topics_raw.split(",") if t.strip()] if topics_raw else list(DEFAULT_INTERNET_TOPICS)
            random.shuffle(topics)
            topics = topics[: min(6, len(topics))]
            per_topic = 3

        items = []
        seen_urls = set()

        def _fetch(topic):
            try:
                return self.fetch_wikimedia_topic(topic, limit=per_topic)
            except Exception:
                return []

        with concurrent.futures.ThreadPoolExecutor(max_workers=min(6, max(1, len(topics)))) as pool:
            for hits in pool.map(_fetch, topics):
                if hits:
                    random.shuffle(hits)
                for item in hits:
                    if item["remoteUrl"] in seen_urls:
                        continue
                    seen_urls.add(item["remoteUrl"])
                    items.append(item)
                    if custom_q and len(items) >= count:
                        break
                if len(items) >= count:
                    break

        # Strip remoteUrl from response
        payload = [
            {
                "id": it["id"],
                "title": it["title"],
                "topic": it["topic"],
                "imageUrl": it["imageUrl"],
            }
            for it in items[:count]
        ]
        self.send_json(200, {"items": payload})

    def handle_proxy_image(self, query_str):
        params = urllib.parse.parse_qs(query_str)
        target_url = (params.get("url") or [""])[0].strip()
        if not target_url.startswith(ALLOWED_PROXY_PREFIXES):
            self.send_text_error(400, "Invalid image URL")
            return

        with CACHE_LOCK:
            cached = IMAGE_CACHE.get(target_url)
        if cached:
            data, ctype = cached
            self.send_image(data, ctype)
            return

        try:
            req = urllib.request.Request(target_url, headers={"User-Agent": "ChillPix/1.0 (local color-by-number)"})
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = resp.read()
                ctype = resp.headers.get("Content-Type", "image/jpeg")
                if not ctype.startswith("image/"):
                    self.send_text_error(502, "Upstream response was not an image")
                    return
            with CACHE_LOCK:
                if len(IMAGE_CACHE) >= MAX_CACHE_ITEMS:
                    IMAGE_CACHE.pop(next(iter(IMAGE_CACHE)))
                IMAGE_CACHE[target_url] = (data, ctype)
            self.send_image(data, ctype)
        except Exception as exc:
            self.send_text_error(502, f"Failed to fetch image: {exc}")

    def generate_with_nano_banana(self, prompt, model_choice, api_key, comp_hint="balanced composition"):
        styled_prompt = (
            f"Create a clean, vibrant, {comp_hint} illustration of: {prompt}. "
            "Keep the entire subject fully inside the frame with clear margin around all edges so nothing sticks out or is cut off. "
            "Use clear shapes, distinct bold colors, simple clean background, and crisp edges "
            "so it looks great when converted to pixel art."
        )
        payload = json.dumps(
            {
                "contents": [
                    {
                        "role": "user",
                        "parts": [{"text": styled_prompt}],
                    }
                ],
                "generationConfig": {
                    "responseModalities": ["TEXT", "IMAGE"],
                },
            }
        ).encode("utf-8")

        candidates = MODEL_CANDIDATES.get(model_choice, MODEL_CANDIDATES["nanobanana"])
        endpoints = ["https://generativelanguage.googleapis.com/v1beta/models"]
        if api_key.startswith("AQ."):
            endpoints.append("https://aiplatform.googleapis.com/v1/publishers/google/models")
        last_err = "Unknown error"

        for base_url in endpoints:
            stop_endpoints = False
            for model_id in candidates:
                url = f"{base_url}/{model_id}:generateContent"
                req = urllib.request.Request(
                    url,
                    data=payload,
                    method="POST",
                    headers={
                        "Content-Type": "application/json",
                        "x-goog-api-key": api_key,
                        "User-Agent": "ChillPix/1.0",
                    },
                )
                try:
                    with urllib.request.urlopen(req, timeout=60) as resp:
                        body = json.loads(resp.read().decode("utf-8"))
                        for cand in body.get("candidates", []):
                            parts = cand.get("content", {}).get("parts", [])
                            for part in parts:
                                inline = part.get("inlineData") or part.get("inline_data")
                                if inline and inline.get("data"):
                                    raw = base64.b64decode(inline["data"])
                                    mime = inline.get("mimeType") or inline.get("mime_type") or "image/png"
                                    return raw, mime, None
                        last_err = f"Model {model_id} returned no image data"
                except urllib.error.HTTPError as exc:
                    err_body = exc.read().decode("utf-8", errors="ignore")
                    if exc.code == 429:
                        last_err = (
                            "Your Gemini API key is on the Free Tier (Nano Banana image quota is 0). "
                            "Enable Pay-as-you-go billing in Google AI Studio, or switch AI Model to Free (Pollinations)."
                        )
                        stop_endpoints = True
                        break
                    last_err = f"{model_id} HTTP {exc.code}: {err_body[:240]}"
                    # Stop trying model aliases on auth errors (try next endpoint if any)
                    if exc.code in (401, 403):
                        break
                except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError) as exc:
                    last_err = f"{model_id}: {exc}"
            if stop_endpoints:
                break

        return None, None, last_err

    def generate_with_pollinations(self, prompt, seed, width=512, height=512, comp_hint="balanced composition"):
        styled_prompt = (
            f"{prompt}, {comp_hint}, entire subject fully inside frame with margin around edges, nothing cut off, "
            "cute pixel art sprite, bold clean colors, simple clean background, high contrast"
        )
        encoded = urllib.parse.quote(styled_prompt, safe="")
        urls = [
            f"https://gen.pollinations.ai/image/{encoded}?model=flux&width={width}&height={height}&seed={urllib.parse.quote(seed)}&nologo=true",
            f"https://image.pollinations.ai/prompt/{encoded}?width={width}&height={height}&seed={urllib.parse.quote(seed)}&nologo=true",
        ]
        last_err = "Unknown error"
        for url in urls:
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "ChillPix/1.0"})
                with urllib.request.urlopen(req, timeout=45) as resp:
                    data = resp.read()
                    ctype = resp.headers.get("Content-Type", "image/jpeg")
                    if not ctype.startswith("image/"):
                        last_err = f"Unexpected content type: {ctype}"
                        continue
                    return data, ctype, None
            except (urllib.error.URLError, TimeoutError, OSError) as exc:
                last_err = str(exc)
        return None, None, last_err


class ThreadingHTTPServerV4(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


class ThreadingHTTPServerV6(http.server.ThreadingHTTPServer):
    address_family = socket.AF_INET6
    allow_reuse_address = True
    daemon_threads = True

    def server_bind(self):
        self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 1)
        super().server_bind()


if __name__ == "__main__":
    servers = [ThreadingHTTPServerV4(("0.0.0.0", PORT), ChromaHandler)]
    try:
        servers.append(ThreadingHTTPServerV6(("::", PORT), ChromaHandler))
    except OSError:
        pass

    print(f"ChillPix running fast (IPv4 + IPv6 threaded) at http://localhost:{PORT}")
    for srv in servers[1:]:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        servers[0].serve_forever()
    except KeyboardInterrupt:
        for srv in servers:
            srv.shutdown()
        print("\nServer stopped.")
