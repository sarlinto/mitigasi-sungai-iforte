import http.server
import socketserver
import webbrowser
import os

PORT = 8000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

def run_server():
    try:
        with socketserver.TCPServer(("", PORT), Handler) as httpd:
            url = f"http://localhost:{PORT}/index.html"
            print(f"Server localhost berjalan di: {url}")
            print("Tekan Ctrl+C untuk menghentikan server.")
            webbrowser.open(url)
            httpd.serve_forever()
    except OSError as e:
        print(f"Error: Port {PORT} sedang digunakan atau gagal dibuka ({e}).")
    except KeyboardInterrupt:
        print("\nServer dihentikan.")

if __name__ == "__main__":
    run_server()