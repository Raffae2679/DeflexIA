'use strict';

// ============================================================
// 1. CONFIGURAÇÕES E ESTADO DA APLICAÇÃO
// ============================================================

const DEFAULT_ENDPOINT = 'http://127.0.0.1:5000/api/classificar';
const REQUEST_TIMEOUT = 20000;
const MAX_MESSAGE_LENGTH = 2000;
const ENDPOINT_STORAGE_KEY = 'deflexai.endpoint';

const $ = id => document.getElementById(id);

const labels = {
    hardware_pc: 'Hardware — computador',
    hardware_periferico: 'Hardware — periférico',
    acesso_conta: 'Acesso à conta',
    conectividade_basica: 'Conectividade',
    saudacao: 'Saudação',
    agradecimento: 'Agradecimento',
    sistema: 'Ação do sistema',
    desconhecido: 'Desconhecido'
};

const urgencies = {
    baixa: 'Baixa',
    media: 'Média',
    alta: 'Alta',
    urgente: 'Urgente'
};

let endpoint = DEFAULT_ENDPOINT;
let busy = false;
let lastJSON = '';
let controller = null;
let generation = 0;

// Contexto da última classificação válida, usado nas respostas aos botões.
let ultimaUrgencia = '';

// ============================================================
// 2. CONFIGURAÇÃO DO ENDPOINT
// ============================================================

function normalizeEndpoint(value) {
    const url = new URL(value.trim());

    if (
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password
    ) {
        throw new Error('Informe uma URL HTTP ou HTTPS válida, sem credenciais.');
    }

    if (url.pathname === '/' || !url.pathname) {
        url.pathname = '/api/classificar';
    } else if (url.pathname.replace(/\/$/, '') === '/api') {
        url.pathname = '/api/classificar';
    } else {
        url.pathname = url.pathname.replace(/\/$/, '');
    }

    url.hash = '';
    return url.href;
}

function loadEndpoint() {
    try {
        const saved = localStorage.getItem(ENDPOINT_STORAGE_KEY);
        return normalizeEndpoint(saved || DEFAULT_ENDPOINT);
    } catch (_) {
        return DEFAULT_ENDPOINT;
    }
}

function saveEndpoint(event) {
    event.preventDefault();

    if (busy) {
        status('Aguarde a requisição atual', 'busy');
        return;
    }

    try {
        const nextEndpoint = normalizeEndpoint($('endpoint').value);
        const changed = nextEndpoint !== endpoint;
        endpoint = nextEndpoint;
        $('endpoint').value = endpoint;

        try {
            localStorage.setItem(ENDPOINT_STORAGE_KEY, endpoint);
        } catch (_) {
            // O site continua funcionando se o armazenamento estiver bloqueado.
        }

        // Um servidor diferente não deve herdar o contexto do chat anterior.
        if (changed) resetChat();

        status('URL salva · não testada');
        $('settings').open = false;
    } catch (error) {
        status('URL inválida', 'error');
        $('endpoint').setCustomValidity(error.message);
        $('endpoint').reportValidity();
    }
}

// ============================================================
// 3. ESTADO VISUAL E MENSAGENS DO CHAT
// ============================================================

function status(message, type = '') {
    $('status').className = 'status ' + type;
    $('status').lastElementChild.textContent = message;
}

function setBusy(value) {
    busy = value;
    $('send').disabled = value;
    $('send').textContent = value ? 'Enviando…' : 'Enviar ↑';

    document.querySelectorAll('[data-example], .options button').forEach(button => {
        button.disabled = value || button.dataset.used === 'true';
    });
}

function addMessage(role, text, options = [], error = false) {
    const row = document.createElement('div');
    row.className = 'message ' + role;

    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = role === 'user' ? 'EU' : 'IA';

    const bubble = document.createElement('div');
    bubble.className = 'bubble' + (error ? ' error' : '');

    const content = document.createElement('div');
    content.textContent = text;
    bubble.append(content);

    const validOptions = options.filter(option =>
        typeof option === 'string' && option.trim()
    );

    if (validOptions.length) {
        const optionRow = document.createElement('div');
        optionRow.className = 'options';

        validOptions.forEach(option => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = option;

            button.addEventListener('click', () => {
                if (busy || button.dataset.used === 'true') return;
                sendMessage(option);
            });

            optionRow.append(button);
        });

        bubble.append(optionRow);
    }

    row.append(avatar, bubble);
    $('messages').append(row);
    $('messages').scrollTop = $('messages').scrollHeight;

    return row;
}

// Converte as tags simples da API em texto, sem inserir HTML remoto no DOM.
function cleanMessage(value) {
    return String(value)
        .replace(/<br\s*\/?\s*>/gi, '\n')
        .replace(/<\/?strong\s*>/gi, '')
        .replace(/<\/?b\s*>/gi, '');
}

function welcome() {
    addMessage(
        'bot',
        'Olá! Sou o assistente experimental de suporte de TI. Descreva seu problema para que os modelos de categoria e urgência possam analisá-lo.'
    );
}

function resetChat() {
    generation++;

    if (controller) controller.abort();
    controller = null;

    // Limpa o contexto para não reutilizar a urgência de outro chamado.
    ultimaUrgencia = '';

    $('messages').replaceChildren();
    $('message').value = '';
    clearInspector();
    setBusy(false);
    status('API não testada');
    welcome();
}

// ============================================================
// 4. PAINEL DE ANÁLISE DOS MODELOS
// ============================================================

function clearInspector() {
    $('category').textContent = '—';
    $('categoryRaw').textContent = 'Aguardando mensagem';

    $('urgency').textContent = '—';
    $('urgency').className = '';
    $('urgencyRaw').textContent = 'Aguardando mensagem';

    $('latency').textContent = '—';
    $('json').textContent = '// Aguardando resposta da API';
    $('copy').disabled = true;
    lastJSON = '';

    // A urgência anterior é mantida durante a consulta; só resetChat a limpa.
}

function showResponse(data, duration) {
    const category = String(data.ia_analise.categoria ?? 'não informado');
    const urgency = String(data.ia_analise.urgencia ?? 'não informado');
    const isSystem = category === 'sistema';
    const validUrgency = Object.hasOwn(urgencies, urgency);

    $('category').textContent = labels[category] || category;
    $('categoryRaw').textContent = category;

    $('urgency').textContent = urgencies[urgency] || urgency;
    $('urgency').className = validUrgency ? 'urg ' + urgency : '';
    $('urgencyRaw').textContent = isSystem
        ? 'Resposta de regra; não é nova inferência'
        : urgency;

    $('latency').textContent = duration.toFixed(0) + ' ms';

    lastJSON = JSON.stringify(data, null, 2);
    $('json').textContent = lastJSON;
    $('copy').disabled = false;
    $('copy').textContent = 'Copiar JSON';
}

function updateUrgencyContext(data) {
    const { categoria, urgencia } = data.ia_analise;

    // Uma resposta de regra não é uma nova classificação do modelo.
    if (categoria === 'sistema') return;

    ultimaUrgencia = Object.hasOwn(urgencies, urgencia) ? urgencia : '';
}

function validateResponse(data) {
    if (
        !data ||
        !data.ia_analise ||
        typeof data.ia_analise !== 'object' ||
        typeof data.ia_analise.categoria !== 'string' ||
        typeof data.ia_analise.urgencia !== 'string' ||
        typeof data.acao_bot?.mensagem !== 'string'
    ) {
        throw new Error('Resposta incompatível com o contrato da API.');
    }
}

// ============================================================
// 5. COMUNICAÇÃO COM A API FLASK
// ============================================================

async function sendMessage(value) {
    const message = String(value).trim();

    if (!message || busy || message.length > MAX_MESSAGE_LENGTH) return;

    const url = new URL(endpoint);
    const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);

    if (location.protocol === 'https:' && url.protocol !== 'https:' && !isLocal) {
        status('HTTPS necessário', 'error');
        $('settings').open = true;
        addMessage('bot', 'Configure uma URL HTTPS para evitar o bloqueio de conteúdo misto.', [], true);
        return;
    }

    // Preserva os botões anteriores se a requisição falhar.
    const previousOptions = [
        ...document.querySelectorAll('.options button:not([data-used="true"])')
    ];

    const run = ++generation;
    setBusy(true);
    clearInspector();
    status('Consultando API…', 'busy');

    addMessage('user', message);
    $('message').value = '';

    const pending = addMessage('bot', 'Consultando os modelos…');
    const start = performance.now();
    const activeController = new AbortController();
    controller = activeController;

    const timeout = setTimeout(() => activeController.abort(), REQUEST_TIMEOUT);

    try {
        // A API recebe a mensagem e a última urgência classificada.
        // Ao clicar em um botão, o backend usa esse valor no marcador {urgencia}.
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                descricao: message,
                urgencia: ultimaUrgencia
            }),
            signal: activeController.signal,
            credentials: 'omit',
            redirect: 'error'
        });

        if (!response.ok) {
            const details = await response.json().catch(() => null);
            const reason = typeof details?.erro === 'string'
                ? details.erro
                : 'a API não retornou sucesso.';
            throw new Error(`HTTP ${response.status} — ${reason}`);
        }

        const data = await response.json();
        validateResponse(data);

        // Ignora respostas de requisições canceladas por um reset do chat.
        if (run !== generation) return;

        pending.remove();
        previousOptions.forEach(button => {
            button.dataset.used = 'true';
        });

        // Guarda a previsão antes de criar os novos botões de troubleshooting.
        updateUrgencyContext(data);
        showResponse(data, performance.now() - start);

        const options = Array.isArray(data.acao_bot.opcoes)
            ? data.acao_bot.opcoes
            : [];

        addMessage('bot', cleanMessage(data.acao_bot.mensagem), options);
        status('API respondeu', 'ok');

    } catch (error) {
        if (run !== generation) return;

        pending.remove();
        status('Falha na conexão', 'error');
        $('settings').open = true;

        let reason;
        if (error.name === 'AbortError') {
            reason = 'A API não respondeu em 20 segundos.';
        } else if (error instanceof TypeError) {
            reason = 'Não foi possível conectar. Verifique URL, servidor, CORS e HTTPS.';
        } else {
            reason = error.message;
        }

        addMessage(
            'bot',
            reason + '\nNenhuma previsão foi gerada pelo site. Tente novamente após conferir a conexão.',
            [],
            true
        );

        $('message').value = message;
        $('json').textContent = '// Nenhuma resposta válida recebida';

    } finally {
        clearTimeout(timeout);

        if (run === generation) {
            controller = null;
            setBusy(false);
            $('message').focus({ preventScroll: true });
        }
    }
}

// ============================================================
// 6. EVENTOS DA INTERFACE
// ============================================================

function bindEvents() {
    $('apiForm').addEventListener('submit', saveEndpoint);

    $('endpoint').addEventListener('input', () => {
        $('endpoint').setCustomValidity('');
    });

    $('chatForm').addEventListener('submit', event => {
        event.preventDefault();
        sendMessage($('message').value);
    });

    $('message').addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
            event.preventDefault();
            if (!busy) $('chatForm').requestSubmit();
        }
    });

    document.querySelectorAll('[data-example]').forEach(button => {
        button.addEventListener('click', () => sendMessage(button.dataset.example));
    });

    $('reset').addEventListener('click', resetChat);

    $('copy').addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(lastJSON);
            $('copy').textContent = 'Copiado';
        } catch (_) {
            $('copy').textContent = 'Selecione o JSON';
        }
    });

    $('menu').addEventListener('click', () => {
        const open = $('links').classList.toggle('open');
        $('menu').setAttribute('aria-expanded', String(open));
    });

    $('links').querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            $('links').classList.remove('open');
            $('menu').setAttribute('aria-expanded', 'false');
        });
    });
}

// ============================================================
// 7. INICIALIZAÇÃO
// ============================================================

function init() {
    endpoint = loadEndpoint();
    $('endpoint').value = endpoint;
    bindEvents();
    welcome();
}

init();
