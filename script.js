(() => {
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
    if ('IntersectionObserver' in window && !motionPreference.matches) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(({ target, isIntersecting }) => {
                if (!isIntersecting) return;
                target.classList.remove('is-waiting');
                observer.unobserve(target);
            });
        }, { threshold: 0.08 });
        document.querySelectorAll('.reveal').forEach((node) => {
            if (node.getBoundingClientRect().top < innerHeight) return;
            node.classList.add('is-waiting');
            observer.observe(node);
        });
    }

    const form = document.querySelector('#booking-form');
    const result = form.querySelector('.form-result');
    const { date, time, name, phone, guests } = form.elements;

    function localDate(now) {
        const pad = (value) => String(value).padStart(2, '0');
        return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    }

    date.min = localDate(new Date());
    form.addEventListener('focusin', () => { date.min = localDate(new Date()); });
    form.addEventListener('input', () => {
        [date, time, name, phone].forEach((field) => field.setCustomValidity(''));
        result.textContent = '';
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const now = new Date();
        date.min = localDate(now);
        const chosen = new Date(`${date.value}T${time.value}`);
        const digits = phone.value.replace(/\D/g, '');

        if (!name.value.trim()) name.setCustomValidity('Введите имя.');
        if (!/^\+?[\d().\s-]+$/.test(phone.value.trim()) || digits.length < 7 || digits.length > 15) {
            phone.setCustomValidity('Введите номер телефона: от 7 до 15 цифр.');
        }
        if (chosen <= now) time.setCustomValidity('Выберите дату и время в будущем.');
        if (!form.reportValidity()) return;

        const prettyDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(chosen);
        const party = guests.selectedOptions[0].textContent;
        result.textContent = `Проверено: ${prettyDate}, ${time.value}, ${party}. Заявка не отправлена, стол не забронирован.`;
    });
    form.querySelector('button[type="submit"]').disabled = false;

    if (!['http:', 'https:'].includes(location.protocol) || !('WebGL2RenderingContext' in window)) return;
    const scene = document.querySelector('#scene');
    const motion = document.querySelector('.motion');

    function loadScene() {
        import('./scene.mjs')
            .then(({ startScene }) => startScene(scene, motion, motionPreference))
            .catch(() => {
                scene.classList.remove('is-live');
                motion.hidden = true;
            });
    }

    if ('requestIdleCallback' in window) requestIdleCallback(loadScene, { timeout: 700 });
    else setTimeout(loadScene, 0);
})();