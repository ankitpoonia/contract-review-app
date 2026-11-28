(function () {
  const WEBHOOK_URL = 'https://helloclaude.app.n8n.cloud/webhook-test/3db29518-c841-456d-9260-c804d521a25e';

  const fileInput = document.getElementById('file-input');
  const dropzone = document.getElementById('dropzone');
  const viewer = document.getElementById('pdf-viewer');
  const errorEl = document.getElementById('upload-error');
  const replaceBtn = document.getElementById('replace-btn');
  const fileName = document.getElementById('file-name');
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  const sendBtn = document.getElementById('send-btn');
  const messages = document.getElementById('messages');

  let currentUrl = null;
  let currentFile = null;
  let busy = false;

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.hidden = !msg;
  }

  function loadFile(file) {
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      showError('Please upload a PDF file.');
      return;
    }
    showError('');
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentFile = file;
    currentUrl = URL.createObjectURL(file);
    viewer.src = currentUrl;
    viewer.hidden = false;
    dropzone.hidden = true;
    fileName.textContent = file.name;
    fileName.hidden = false;
    replaceBtn.hidden = false;
    addMessage('Contract loaded: ' + file.name + '. Ask me anything about it.', 'bot');
    fileInput.value = '';
    updateSend();
  }

  fileInput.addEventListener('change', () => loadFile(fileInput.files[0]));
  replaceBtn.addEventListener('click', () => fileInput.click());

  ['dragenter', 'dragover'].forEach(ev =>
    dropzone.addEventListener(ev, e => { e.preventDefault(); dropzone.classList.add('dragover'); }));
  ['dragleave', 'drop'].forEach(ev =>
    dropzone.addEventListener(ev, e => { e.preventDefault(); dropzone.classList.remove('dragover'); }));
  dropzone.addEventListener('drop', e => loadFile(e.dataTransfer.files[0]));

  function addMessage(text, who) {
    const el = document.createElement('div');
    el.className = 'message ' + who;
    el.textContent = text;
    messages.appendChild(el);
    messages.scrollTop = messages.scrollHeight;
    return el;
  }

  // Assistant reply: response, then citations and reasoning beneath it.
  function addAnswer(data) {
    const el = document.createElement('div');
    el.className = 'message bot answer';

    const resp = document.createElement('div');
    resp.style.whiteSpace = 'pre-wrap';
    resp.textContent = data.response;
    el.appendChild(resp);

    if (data.citation.length) {
      const label = document.createElement('div');
      label.className = 'answer-label';
      label.textContent = 'Citations';
      el.appendChild(label);
      data.citation.forEach(c => {
        const q = document.createElement('blockquote');
        q.className = 'citation';
        q.textContent = c;
        el.appendChild(q);
      });
    }

    if (data.reasoning) {
      const label = document.createElement('div');
      label.className = 'answer-label';
      label.textContent = 'Reasoning';
      el.appendChild(label);
      const r = document.createElement('div');
      r.className = 'reasoning';
      r.textContent = data.reasoning;
      el.appendChild(r);
    }

    messages.appendChild(el);
    messages.scrollTop = messages.scrollHeight;
  }

  // Accepts the documented object, or n8n-style wrappers (array / {output}).
  function normalize(raw) {
    let d = raw;
    if (Array.isArray(d)) d = d[0];
    if (d && typeof d.output === 'string') d = JSON.parse(d.output);
    else if (d && typeof d.output === 'object' && d.output) d = d.output;
    if (!d || typeof d.response !== 'string') throw new Error('Unexpected response format');
    return {
      response: d.response,
      citation: Array.isArray(d.citation) ? d.citation.filter(c => typeof c === 'string') : [],
      reasoning: typeof d.reasoning === 'string' ? d.reasoning : ''
    };
  }

  async function askWebhook(message) {
    const body = new FormData();
    body.append('file', currentFile, currentFile.name);
    body.append('message', message);
    const res = await fetch(WEBHOOK_URL, { method: 'POST', body });
    if (!res.ok) throw new Error('Webhook returned ' + res.status);
    return normalize(await res.json());
  }

  async function send(text) {
    if (busy) return;
    if (!currentFile) {
      showError('Upload a contract PDF before asking a question.');
      return;
    }
    showError('');
    busy = true;
    updateSend();
    addMessage(text, 'user');

    const typing = document.createElement('div');
    typing.className = 'message bot typing';
    typing.innerHTML = '<span></span><span></span><span></span>';
    typing.setAttribute('aria-label', 'Assistant is typing');
    messages.appendChild(typing);
    messages.scrollTop = messages.scrollHeight;

    try {
      const data = await askWebhook(text);
      typing.remove();
      addAnswer(data);
    } catch (err) {
      typing.remove();
      addMessage('Sorry, something went wrong reaching the review service. Please try again.', 'bot error-msg');
      console.error(err);
    } finally {
      busy = false;
      updateSend();
    }
  }

  function updateSend() {
    sendBtn.disabled = busy || !input.value.trim();
  }

  input.addEventListener('input', updateSend);

  form.addEventListener('submit', e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || busy) return;
    if (!currentFile) {
      showError('Upload a contract PDF before asking a question.');
      return;
    }
    input.value = '';
    send(text);
  });

  document.querySelectorAll('.chip').forEach(chip =>
    chip.addEventListener('click', () => send(chip.textContent)));
})();
