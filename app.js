(function () {
  const INGEST_URL = 'https://helloclaude.app.n8n.cloud/webhook-test/49268405-da3d-4bc2-a593-4c9a5e18aa91';
  const CHAT_URL = 'https://helloclaude.app.n8n.cloud/webhook-test/fa87ba59-5c22-471b-9326-f328e0e0886e';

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
  const indexStatus = document.getElementById('index-status');
  const chips = document.querySelectorAll('.chip');

  let currentUrl = null;
  let ready = false;    // true once the current contract has been ingested
  let indexing = false;
  let busy = false;

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.hidden = !msg;
  }

  async function loadFile(file) {
    // One upload at a time: the backend holds a single shared contract.
    if (!file || indexing || busy) return;
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      showError('Please upload a PDF file.');
      return;
    }
    showError('');
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = URL.createObjectURL(file);
    viewer.src = currentUrl;
    viewer.hidden = false;
    dropzone.hidden = true;
    fileName.textContent = file.name;
    fileName.hidden = false;
    replaceBtn.hidden = false;
    fileInput.value = '';

    ready = false;
    indexing = true;
    indexStatus.hidden = false;
    updateControls();
    try {
      await ingest(file);
      ready = true;
      addMessage('Contract loaded: ' + file.name + '. Ask me anything about it.', 'bot');
    } catch (err) {
      showError('Could not index this contract. Click "Upload new" to try again.');
      console.error(err);
    } finally {
      indexing = false;
      indexStatus.hidden = true;
      updateControls();
    }
  }

  async function ingest(file) {
    const body = new FormData();
    body.append('data', file, file.name);
    const res = await fetch(INGEST_URL, { method: 'POST', body });
    if (!res.ok) throw new Error('Ingestion webhook returned ' + res.status);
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
    body.append('message', message);
    const res = await fetch(CHAT_URL, { method: 'POST', body });
    if (!res.ok) throw new Error('Webhook returned ' + res.status);
    return normalize(await res.json());
  }

  async function send(text) {
    if (busy || !ready) return;
    showError('');
    busy = true;
    updateControls();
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
      updateControls();
    }
  }

  function updateControls() {
    input.disabled = !ready;
    sendBtn.disabled = !ready || busy || !input.value.trim();
    chips.forEach(chip => { chip.disabled = !ready || busy; });
    replaceBtn.disabled = indexing || busy;
  }

  input.addEventListener('input', updateControls);

  form.addEventListener('submit', e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || busy || !ready) return;
    input.value = '';
    send(text);
  });

  chips.forEach(chip =>
    chip.addEventListener('click', () => send(chip.textContent)));

  updateControls();
})();
