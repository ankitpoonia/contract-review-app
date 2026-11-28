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

The webhook address is set in `WEBHOOK_URL` at the top of `app.js`. Each question sends a `POST` request (`multipart/form-data`) with two fields:

- `file`: the uploaded PDF
- `message`: the question

The webhook must allow requests from the page (CORS) and reply with JSON:

```json
{
  "response": "Answer based on the contract",
  "citation": ["Supporting clause with its section or page"],
  "reasoning": "How the citations support the answer"
}
```

An n8n `/webhook-test/` address only works while the workflow is listening for a test event. For regular use, activate the workflow and use its `/webhook/` address.

## Privacy

Asking a question sends the whole contract to the webhook. Don't use confidential documents unless you trust and have secured that service.
