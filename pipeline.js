'use strict';

(() => {
    const pipeline = document.getElementById('pipeline');
    if (!pipeline) return;

    const rail = pipeline.querySelector('[data-pipeline-rail]');
    const steps = [...rail.querySelectorAll('button')];
    const scenes = steps.map(button => {
        const panel = document.getElementById(button.getAttribute('aria-controls'));
        const typing = panel.querySelector('[data-pipeline-type]');
        let typedText;

        if (typing) {
            const fullText = typing.textContent;
            const accessibleText = document.createElement('span');
            accessibleText.className = 'sr-only';
            accessibleText.textContent = fullText;

            const visualText = document.createElement('span');
            visualText.setAttribute('aria-hidden', 'true');
            visualText.textContent = fullText;
            typing.replaceChildren(accessibleText, visualText);

            // Pause a little longer at word and sentence boundaries.
            const interval = Number(typing.dataset.pipelineType);
            let time = 220;
            const timings = [...fullText].map((character, index) => {
                time += interval + (index % 5) * 4;
                if (character === ' ') time += 30;
                if (/[,.!?]/.test(character)) time += 65;
                return time;
            });
            typedText = { fullText, visualText, timings, length: fullText.length };
        }

        return {
            panel,
            duration: Number(panel.dataset.duration),
            reveals: [...panel.querySelectorAll('[data-reveal-at]')].map(element => ({
                element,
                time: Number(element.dataset.revealAt)
            })),
            typedText
        };
    });

    const controls = pipeline.querySelector('[data-pipeline-controls]');
    const play = controls.querySelector('[data-pipeline-action="play"]');
    const previous = controls.querySelector('[data-pipeline-action="previous"]');
    const next = controls.querySelector('[data-pipeline-action="next"]');
    const reset = controls.querySelector('[data-pipeline-action="reset"]');
    const position = controls.querySelector('[data-pipeline-position]');
    const branches = pipeline.querySelector('[data-pipeline-branches]');
    const outcomes = [...pipeline.querySelectorAll('[data-pipeline-outcome]')];
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const decisionIndex = scenes.findIndex(scene => scene.panel.contains(branches));
    const lastIndex = scenes.length - 1;

    let index = 0;
    let elapsed = scenes[0].duration;
    let started = false;
    let running = false;
    let frame = 0;
    let lastTime = 0;

    function showProgress() {
        const { duration, reveals, typedText } = scenes[index];

        for (const { element, time } of reveals) {
            const pending = elapsed < time;
            if (element.classList.contains('pipeline-pending') === pending) continue;
            element.classList.toggle('pipeline-pending', pending);
            element.toggleAttribute('inert', pending);
        }

        if (!typedText) return;

        const nextCharacter = typedText.timings.findIndex(time => elapsed < time);
        const complete = nextCharacter === -1 || elapsed >= duration;
        const length = complete ? typedText.fullText.length : nextCharacter;
        if (length === typedText.length) return;
        typedText.length = length;
        typedText.visualText.textContent = typedText.fullText.slice(0, length);
        typedText.visualText.classList.toggle('pipeline-type-writing', !complete);
    }

    function updateControls() {
        const finished = index === lastIndex && elapsed >= scenes[index].duration;
        play.textContent = running ? 'Pausar' : !started ? 'Iniciar' : finished ? 'Rever demonstração' : 'Continuar';
        previous.setAttribute('aria-disabled', String(index === 0));
        next.setAttribute('aria-disabled', String(index === lastIndex));
    }

    function selectStage(nextIndex, time) {
        index = nextIndex;
        elapsed = time;
        scenes.forEach(({ panel }, sceneIndex) => {
            panel.hidden = sceneIndex !== index;
            if (sceneIndex === index) steps[sceneIndex].setAttribute('aria-current', 'step');
            else steps[sceneIndex].removeAttribute('aria-current');
        });
        const label = steps[index].querySelector('.pipeline-step-label').textContent;
        const announcement = `Etapa ${index + 1} de ${scenes.length} · ${label}`;
        if (position.textContent !== announcement) position.textContent = announcement;
        showProgress();
        updateControls();
    }

    function stopPlayback() {
        cancelAnimationFrame(frame);
        running = false;
        pipeline.classList.remove('pipeline-playing');
        updateControls();
    }

    function tick(now) {
        const { duration } = scenes[index];
        elapsed = Math.min(duration, elapsed + now - lastTime);
        lastTime = now;
        showProgress();

        if (elapsed >= duration) {
            if (index === lastIndex || index === decisionIndex) {
                // Let the visitor choose a troubleshooting outcome at their pace.
                stopPlayback();
                return;
            }
            selectStage(index + 1, 0);
        }
        frame = requestAnimationFrame(tick);
    }

    function showOutcome(value) {
        outcomes.forEach(outcome => {
            outcome.hidden = outcome.dataset.pipelineOutcome !== value;
        });
    }

    function clearOutcome() {
        for (const option of branches.querySelectorAll('input')) option.checked = false;
        showOutcome('none');
    }

    function goTo(nextIndex) {
        if (nextIndex < 0 || nextIndex > lastIndex) return;
        stopPlayback();
        started = true;
        selectStage(nextIndex, scenes[nextIndex].duration);
    }

    play.addEventListener('click', () => {
        if (running) {
            stopPlayback();
            return;
        }

        let nextIndex = index;
        let time = elapsed;
        if (!started || elapsed >= scenes[index].duration) {
            nextIndex = started && index < lastIndex ? index + 1 : 0;
            if (nextIndex === 0) clearOutcome();
            time = 0;
        }

        started = true;
        if (reducedMotion.matches) {
            selectStage(nextIndex, scenes[nextIndex].duration);
            return;
        }

        selectStage(nextIndex, time);
        running = true;
        pipeline.classList.add('pipeline-playing');
        updateControls();
        lastTime = performance.now();
        frame = requestAnimationFrame(tick);
    });

    previous.addEventListener('click', () => goTo(index - 1));
    next.addEventListener('click', () => goTo(index + 1));
    reset.addEventListener('click', () => {
        stopPlayback();
        clearOutcome();
        started = false;
        selectStage(0, scenes[0].duration);
    });
    steps.forEach((button, stepIndex) => button.addEventListener('click', () => goTo(stepIndex)));
    branches.addEventListener('focusin', () => {
        if (running) stopPlayback();
    });
    branches.addEventListener('change', event => {
        showOutcome(event.target.value);
        elapsed = scenes[index].duration;
        showProgress();
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && running) stopPlayback();
    });
    reducedMotion.addEventListener('change', event => {
        if (!event.matches) return;
        stopPlayback();
        selectStage(index, scenes[index].duration);
    });

    const preview = pipeline.querySelector('[data-pipeline-try]');
    const form = preview.querySelector('form');
    const message = form.elements.descricao;
    const result = preview.querySelector('[data-preview-result]');
    const previewStatus = preview.querySelector('[data-preview-status]');
    const wordList = preview.querySelector('[data-preview-words]');
    const pairList = preview.querySelector('[data-preview-pairs]');
    const transfer = preview.querySelector('[data-preview-transfer]');
    const labMessage = document.getElementById('message');
    const wordLimit = 12;
    let previewMessage = '';

    function displayTerms(list, terms) {
        list.replaceChildren(...terms.map(term => {
            const item = document.createElement('li');
            item.textContent = term;
            return item;
        }));
        list.hidden = !terms.length;
    }

    preview.addEventListener('toggle', () => {
        if (preview.open && running) stopPlayback();
    });
    message.addEventListener('input', () => {
        previewMessage = '';
        result.hidden = true;
        previewStatus.textContent = '';
    });
    form.addEventListener('submit', event => {
        event.preventDefault();
        const value = message.value.trim();
        const words = value.toLocaleLowerCase('pt-BR').normalize('NFC').match(/[\p{L}\p{N}]+/gu) ?? [];
        if (!words.length) {
            previewStatus.textContent = 'Digite uma descrição com ao menos uma palavra ou número.';
            message.focus();
            return;
        }

        previewMessage = value;
        const visibleWords = words.slice(0, wordLimit);
        const pairs = visibleWords.slice(1).map((word, i) => `${visibleWords[i]} ${word}`);
        displayTerms(wordList, visibleWords);
        displayTerms(pairList, pairs);
        preview.querySelector('[data-preview-no-pairs]').hidden = pairs.length > 0;
        result.hidden = false;
        previewStatus.textContent = words.length > wordLimit
            ? `Prévia pronta: mostrando os ${wordLimit} primeiros termos.`
            : 'Prévia pronta. Nenhuma classificação foi executada.';
    });
    transfer.addEventListener('click', () => {
        if (!previewMessage || !labMessage) return;
        if (labMessage.value.trim() && labMessage.value.trim() !== previewMessage) {
            previewStatus.textContent = 'O laboratório já tem um rascunho. Limpe a mensagem lá para preencher com esta descrição.';
            return;
        }
        labMessage.value = previewMessage;
        labMessage.focus({ preventScroll: true });
        labMessage.scrollIntoView({ block: 'center' });
    });

    selectStage(0, scenes[0].duration);
    pipeline.classList.add('pipeline-ready');
    controls.hidden = false;
    rail.hidden = false;
    branches.hidden = false;
    preview.hidden = false;
})();
