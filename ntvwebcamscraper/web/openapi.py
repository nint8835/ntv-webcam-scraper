"""Print the API schema without starting the web server."""

import json

from ntvwebcamscraper.web import app

if __name__ == "__main__":
    print(json.dumps(app.openapi()))
