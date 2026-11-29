# Contract Review

A small web app for asking questions about a PDF contract. Built with plain HTML, CSS and JavaScript, with no frameworks or build step.

## Key features

- Upload a PDF by clicking or dragging it in, and read it in the left panel
- Ask questions in the chat panel on the right, or use the quick-question buttons
- Answers come from an n8n webhook and show the response, supporting citations and reasoning
- Two panels that scroll independently, stacking on narrow screens

## Run it locally

1. Download or clone this repository:

   ```bash
   git clone https://github.com/ankitpoonia/contract-review-app.git
   ```

2. Open `index.html` in a web browser. There is nothing to install.

If you prefer to run it on a local server (requires Python 3), run this inside the project folder and open http://localhost:8000:

```bash
python3 -m http.server 8000
```

## Webhook setup

The app uses two webhooks, set at the top of `app.js`. Both receive a `POST` request (`multipart/form-data`):

- `INGEST_URL`: called once after upload, with the PDF in the `data` field. Chat stays disabled until it succeeds.
- `CHAT_URL`: called for each question, with the text in the `message` field.

The backend holds one contract at a time, and each upload replaces it.

Both webhooks must allow requests from the page (CORS). The ingestion webhook should reply only after indexing has finished. The chat webhook replies with JSON:

```json
{
  "response": "Answer based on the contract",
  "citation": ["Supporting clause with its section or page"],
  "reasoning": "How the citations support the answer"
}
```

An n8n `/webhook-test/` address only works while the workflow is listening for a test event. For regular use, activate the workflows and use their `/webhook/` addresses.

## Privacy

Uploading a contract sends the whole file to the ingestion webhook. Don't use confidential documents unless you trust and have secured that service.
