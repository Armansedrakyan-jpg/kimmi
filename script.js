(() => {
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');

    /* Шапка: фон и линия появляются после начала прокрутки. */
    const header = document.querySelector('[data-header]');
    const onScroll = () => header.classList.toggle('is-scrolled', scrollY > 24);
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    /* Появление блоков при прокрутке. */
    if ('IntersectionObserver' in window && !motionPreference.matches) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(({ target, isIntersecting }) => {
                if (!isIntersecting) return;
                target.classList.remove('is-waiting');
                observer.unobserve(target);
            });
        }, { threshold: 0.08 });
        document.querySelectorAll('.reveal').forEach((node, index) => {
            if (node.getBoundingClientRect().top < innerHeight) return;
            node.classList.add('is-waiting');
            node.style.transitionDelay = `${(index % 3) * 90}ms`;
            observer.observe(node);
        });
    }

    /* Вкладки меню (клавиатура: стрелки влево/вправо). */
    const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
    function selectTab(tab) {
        tabs.forEach((item) => {
            const active = item === tab;
            item.setAttribute('aria-selected', String(active));
            item.tabIndex = active ? 0 : -1;
            document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
        });
    }
    tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => selectTab(tab));
        tab.addEventListener('keydown', (event) => {
            if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
            const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
            selectTab(next);
            next.focus();
        });
    });

    /* Бронь. Время — слоты по 30 минут в часы работы. */
    const OPEN = { start: '08:00', end: '22:00', step: 30 };
    const form = document.querySelector('#booking-form');
    const done = document.querySelector('.booking-done');
    const { date, time, name, phone, guests } = form.elements;
    const pad = (value) => String(value).padStart(2, '0');
    const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const toMinutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

    function fillSlots() {
        const now = new Date();
        const isToday = date.value === localDate(now);
        const earliest = isToday ? now.getHours() * 60 + now.getMinutes() + 60 : 0;
        const previous = time.value;
        time.textContent = '';
        for (let t = toMinutes(OPEN.start); t <= toMinutes(OPEN.end); t += OPEN.step) {
            if (t < earliest) continue;
            const value = `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
            time.add(new Option(value, value, false, value === previous));
        }
        if (!time.options.length) time.add(new Option('Нет свободного времени', '', true, true));
        if (!previous && time.querySelector('option[value="19:00"]')) time.value = '19:00';
    }

    const today = new Date();
    date.min = localDate(today);
    date.value = localDate(today);
    if (today.getHours() >= 21) {
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);
        date.value = localDate(tomorrow);
    }
    fillSlots();
    date.addEventListener('change', fillSlots);

    form.addEventListener('input', () => {
        [date, time, name, phone].forEach((field) => field.setCustomValidity(''));
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const digits = phone.value.replace(/\D/g, '');
        if (!date.value || date.value < localDate(new Date())) date.setCustomValidity('Выберите дату не раньше сегодняшней.');
        if (!time.value) time.setCustomValidity('На эту дату нет свободного времени — выберите другой день.');
        if (!name.value.trim()) name.setCustomValidity('Введите имя.');
        if (!/^\+?[\d().\s-]+$/.test(phone.value.trim()) || digits.length < 7 || digits.length > 15) {
            phone.setCustomValidity('Введите номер телефона: от 7 до 15 цифр.');
        }
        if (!form.reportValidity()) return;

        /* Демо: заявка никуда не отправляется. Сюда подключается Netlify Forms, Telegram-бот или система ресторана. */
        const chosen = new Date(`${date.value}T${time.value}`);
        const prettyDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' }).format(chosen);
        const party = guests.selectedOptions[0].textContent;
        done.querySelector('.done-title').textContent = `Спасибо, ${name.value.trim()}!`;
        done.querySelector('.done-text').textContent = `${prettyDate}, ${time.value} · ${party}. Администратор перезвонит в течение 15 минут, чтобы подтвердить бронь.`;
        form.hidden = true;
        done.hidden = false;
        done.scrollIntoView({ block: 'nearest', behavior: motionPreference.matches ? 'auto' : 'smooth' });
    });

    done.querySelector('[data-book-again]').addEventListener('click', () => {
        form.reset();
        date.value = localDate(new Date());
        fillSlots();
        done.hidden = true;
        form.hidden = false;
        name.focus();
    });
    form.querySelector('button[type="submit"]').disabled = false;

    /* 3D-сцена: только по HTTP и при поддержке WebGL2, грузится в простое. */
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
