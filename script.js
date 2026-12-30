(() => {
    const root = document.documentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const hasGsap = 'gsap' in window && 'ScrollTrigger' in window;
    const animate = hasGsap && !reduced.matches;
    if (!animate) root.classList.remove('motion-ok');

    /* ── Шапка: фон после начала скролла, прячется при скролле вниз ── */
    const header = document.querySelector('[data-header]');
    let lastY = scrollY;
    function onScroll() {
        const y = scrollY;
        header.classList.toggle('is-scrolled', y > 24);
        header.classList.toggle('is-hidden', y > lastY && y > innerHeight * .9);
        lastY = y;
    }
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    setupTabs();
    setupBooking();
    loadScene();

    if (!animate) return;

    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    if (window.SplitText) gsap.registerPlugin(window.SplitText);
    gsap.defaults({ ease: 'expo.out', duration: 1.4 });

    /* ── Плавный скролл ── */
    let lenis = null;
    if (window.Lenis) {
        lenis = new window.Lenis({ lerp: .085, wheelMultiplier: .9, anchors: { offset: -72 } });
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add((time) => lenis.raf(time * 1000));
        gsap.ticker.lagSmoothing(0);
        lenis.stop();
    }

    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fontsReady.then(() => {
        const intro = buildIntro();
        buildScroll();
        playPreloader(() => {
            lenis && lenis.start();
            intro.play();
        });
        ScrollTrigger.refresh();
    });

    function split(el, type) {
        if (!window.SplitText) return null;
        return new window.SplitText(el, { type, linesClass: 'split-line', wordsClass: 'word', charsClass: 'char', mask: type.includes('lines') ? 'lines' : undefined });
    }

    /* ── Прелоадер: счётчик и шторка ── */
    function playPreloader(done) {
        const pre = document.querySelector('.preloader');
        const bar = pre.querySelector('.preloader-bar i');
        const count = pre.querySelector('.preloader-count');
        const state = { p: 0 };
        gsap.timeline({ onComplete: () => { pre.remove(); } })
            .to(state, { p: 100, duration: 1.3, ease: 'power2.inOut', onUpdate: () => {
                count.textContent = String(Math.round(state.p)).padStart(3, '0');
                bar.style.transform = `scaleX(${state.p / 100})`;
            } })
            .to(pre.querySelector('.preloader-inner'), { yPercent: -30, autoAlpha: 0, duration: .7, ease: 'power3.in' })
            .to(pre, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, '-=.15')
            .add(done, '-=.75');
    }

    /* ── Интро главного экрана ── */
    function buildIntro() {
        const title = document.querySelector('[data-hero-title]');
        const s = split(title, 'chars');
        const chars = s ? s.chars : [title];
        return gsap.timeline({ paused: true })
            .from(chars, { yPercent: 120, rotate: 6, duration: 1.6, stagger: .07 })
            .from('#scene', { scale: .7, autoAlpha: 0, y: 60, duration: 2.2 }, .15)
            .from('.hero-glow', { autoAlpha: 0, scale: 1.3, duration: 2.4, ease: 'power2.out' }, 0)
            .from('.hero-kicker, .header', { y: -20, autoAlpha: 0, duration: 1.2, stagger: .1 }, .4)
            .from('[data-hero-fade]', { y: 30, autoAlpha: 0, duration: 1.2, stagger: .1 }, .6)
            .from('.hero-end', { '--line': 0, borderTopColor: 'transparent', duration: 1 }, .6);
    }

    function buildScroll() {
        const mm = gsap.matchMedia();

        /* Hero уходит в глубину: логотип разъезжается, стакан уменьшается и вращается. */
        gsap.timeline({ scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: 1 } })
            .to('[data-hero-title] .char', { yPercent: (i) => (i % 2 ? -40 : -70), xPercent: (i, el, all) => (i - (all.length - 1) / 2) * 22, autoAlpha: .15, ease: 'none' }, 0)
            .to('#scene', { scale: .72, yPercent: 18, ease: 'none' }, 0)
            .to('.hero-end', { yPercent: 60, autoAlpha: 0, ease: 'none' }, 0)
            .to('.hero-glow', { scale: 1.4, autoAlpha: .4, ease: 'none' }, 0);
        ScrollTrigger.create({
            trigger: '[data-hero]', start: 'top top', end: 'bottom top',
            onUpdate: (self) => window.dispatchEvent(new CustomEvent('kimmi:scroll', { detail: self.progress })),
        });

        /* Бегущая строка: ускоряется и меняет направление от скорости скролла. */
        const track = document.querySelector('[data-ticker]');
        const loop = gsap.to(track, { xPercent: -50, duration: 40, ease: 'none', repeat: -1 });
        let skewTo = gsap.quickTo(track, 'skewX', { duration: .5, ease: 'power3' });
        ScrollTrigger.create({
            onUpdate(self) {
                const v = self.getVelocity();
                loop.timeScale(gsap.utils.clamp(-6, 6, 1 + Math.abs(v) / 400) * (self.direction || 1));
                skewTo(gsap.utils.clamp(-8, 8, v / -300));
                gsap.delayedCall(.15, () => { gsap.to(loop, { timeScale: self.direction || 1, duration: .8 }); skewTo(0); });
            },
        });

        /* Манифест: слова проявляются по мере прокрутки. */
        const manifest = document.querySelector('[data-words]');
        const words = split(manifest, 'words');
        if (words) {
            gsap.fromTo(words.words, { opacity: .12 }, { opacity: 1, stagger: .1, ease: 'none',
                scrollTrigger: { trigger: manifest, start: 'top 80%', end: 'bottom 45%', scrub: true } });
        }

        /* Счётчики. */
        document.querySelectorAll('[data-count]').forEach((el) => {
            const end = Number(el.dataset.count);
            const obj = { v: 0 };
            gsap.to(obj, { v: end, duration: 2, ease: 'power2.out',
                scrollTrigger: { trigger: el, start: 'top 90%', once: true },
                onUpdate: () => { el.textContent = Math.round(obj.v); } });
        });

        /* Заголовки: строки выезжают из-под маски. */
        document.querySelectorAll('[data-split]').forEach((el) => {
            const s = split(el, 'lines');
            if (!s) return;
            gsap.from(s.lines, { yPercent: 110, duration: 1.4, stagger: .1,
                scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
        });

        /* Плавное появление блоков. */
        gsap.utils.toArray('[data-fade]').forEach((el) => {
            gsap.from(el, { y: 50, autoAlpha: 0, duration: 1.4,
                scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
        });

        /* Кино-сцена: кадр раскрывается на весь экран, день сменяется вечером. */
        const cinema = document.querySelector('[data-cinema]');
        const clock = cinema.querySelector('[data-clock]');
        const time = { m: 8 * 60 };
        const nightTitle = split(cinema.querySelector('[data-cinema-night-title]'), 'chars');
        const dayTitle = split(cinema.querySelector('[data-cinema-day-title]'), 'chars');
        if (nightTitle) gsap.set(nightTitle.chars, { yPercent: 110, autoAlpha: 0 });

        mm.add({ desktop: '(min-width: 52.01rem)', mobile: '(max-width: 52rem)' }, (ctx) => {
            const inset = ctx.conditions.desktop ? '22% 26% 22% 26%' : '24% 8% 24% 8%';
            const tl = gsap.timeline({
                defaults: { ease: 'none' },
                scrollTrigger: { trigger: cinema, start: 'top top', end: '+=260%', pin: '.cinema-sticky', scrub: 1, anticipatePin: 1 },
            });
            tl.fromTo('[data-cinema-frame]', { clipPath: `inset(${inset} round 1.5rem)` }, { clipPath: 'inset(0% 0% 0% 0% round 0rem)', duration: 1 }, 0)
              .fromTo('[data-cinema-img]', { scale: 1.35 }, { scale: 1, duration: 1.2 }, 0)
              .from(dayTitle ? dayTitle.chars : '[data-cinema-day-title]', { yPercent: 110, autoAlpha: 0, stagger: .02, duration: .4 }, .55)
              .from('[data-cinema-sub], .cinema-clock', { y: 30, autoAlpha: 0, duration: .4 }, .7)
              .to({}, { duration: .4 })
              .to(dayTitle ? dayTitle.chars : '[data-cinema-day-title]', { yPercent: -110, autoAlpha: 0, stagger: .015, duration: .35 }, 1.5)
              .to('[data-cinema-night]', { clipPath: 'inset(0% 0 0 0)', duration: 1 }, 1.5)
              .fromTo('[data-cinema-night-img]', { scale: 1.3, yPercent: 8 }, { scale: 1.05, yPercent: 0, duration: 1.3 }, 1.5)
              .to('[data-cinema-img]', { scale: 1.12, yPercent: -6, duration: 1 }, 1.5)
              .to(time, { m: 23 * 60, duration: 1, onUpdate: () => {
                  const h = Math.floor(time.m / 60), m = Math.round((time.m % 60) / 15) * 15 % 60;
                  clock.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
              } }, 1.5)
              .to(nightTitle ? nightTitle.chars : '[data-cinema-night-title]', { yPercent: 0, autoAlpha: 1, stagger: .02, duration: .4 }, 2.05)
              .to({}, { duration: .4 });
        });

        /* Блюда: горизонтальная лента на десктопе с параллаксом внутри карточек. */
        mm.add('(min-width: 52.01rem)', () => {
            const section = document.querySelector('[data-hscroll]');
            const trackEl = section.querySelector('[data-hscroll-track]');
            const distance = () => trackEl.scrollWidth - innerWidth;
            const move = gsap.to(trackEl, { x: () => -distance(), ease: 'none',
                scrollTrigger: { trigger: section, start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 } });
            section.querySelectorAll('[data-parallax]').forEach((img) => {
                gsap.fromTo(img, { xPercent: -8 }, { xPercent: 8, ease: 'none',
                    scrollTrigger: { trigger: img.parentElement, containerAnimation: move, start: 'left right', end: 'right left', scrub: true } });
            });
            section.querySelectorAll('.dish').forEach((dish) => {
                gsap.from(dish.querySelector('.dish-media'), { clipPath: 'inset(100% 0 0 0 round 1.25rem)', duration: 1.6, ease: 'expo.inOut',
                    scrollTrigger: { trigger: dish, containerAnimation: move, start: 'left 85%', once: true } });
            });
        });
        mm.add('(max-width: 52rem)', () => {
            document.querySelectorAll('[data-hscroll] .dish').forEach((dish) => {
                gsap.from(dish.querySelector('.dish-media'), { clipPath: 'inset(100% 0 0 0 round 1.25rem)', duration: 1.6, ease: 'expo.inOut',
                    scrollTrigger: { trigger: dish, start: 'top 85%', once: true } });
                gsap.fromTo(dish.querySelector('img'), { yPercent: -6 }, { yPercent: 6, ease: 'none',
                    scrollTrigger: { trigger: dish, start: 'top bottom', end: 'bottom top', scrub: true } });
            });
        });

        /* Бронь: секция «раскрывается» из скруглённой карточки во всю ширину. */
        gsap.fromTo('[data-booking]', { '--inset': '4vw', '--radius': '2.5rem' }, { '--inset': '0vw', '--radius': '0rem', ease: 'none',
            scrollTrigger: { trigger: '[data-booking]', start: 'top bottom', end: 'top 25%', scrub: true } });

        /* Финальный логотип в подвале. */
        const giant = split(document.querySelector('[data-footer-word]'), 'chars');
        if (giant) {
            gsap.from(giant.chars, { yPercent: 100, stagger: .06, ease: 'none',
                scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: 1 } });
        }

        /* Магнитные кнопки (только мышь). */
        mm.add('(hover: hover) and (pointer: fine)', () => {
            document.querySelectorAll('[data-magnetic]').forEach((el) => {
                const xTo = gsap.quickTo(el, 'x', { duration: .6, ease: 'power3' });
                const yTo = gsap.quickTo(el, 'y', { duration: .6, ease: 'power3' });
                el.addEventListener('pointermove', (e) => {
                    const r = el.getBoundingClientRect();
                    xTo((e.clientX - r.left - r.width / 2) * .25);
                    yTo((e.clientY - r.top - r.height / 2) * .35);
                });
                el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
            });
        });

        addEventListener('load', () => ScrollTrigger.refresh());
    }

    /* ── Вкладки меню ── */
    function setupTabs() {
        const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
        function select(tab) {
            tabs.forEach((item) => {
                const active = item === tab;
                item.setAttribute('aria-selected', String(active));
                item.tabIndex = active ? 0 : -1;
                const panel = document.getElementById(item.getAttribute('aria-controls'));
                panel.hidden = !active;
                if (active && animate) {
                    window.gsap.fromTo(panel.children, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .9, stagger: .06, ease: 'expo.out' });
                }
            });
        }
        tabs.forEach((tab, index) => {
            tab.addEventListener('click', () => select(tab));
            tab.addEventListener('keydown', (event) => {
                if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
                select(next);
                next.focus();
            });
        });
    }

    /* ── Бронь (демо: заявка никуда не отправляется) ── */
    function setupBooking() {
        const OPEN = { start: '08:00', end: '22:00', step: 30 };
        const form = document.querySelector('#booking-form');
        const done = document.querySelector('.booking-done');
        const { date, time, name, phone, guests } = form.elements;
        const pad = (v) => String(v).padStart(2, '0');
        const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

        function fillSlots() {
            const now = new Date();
            const earliest = date.value === localDate(now) ? now.getHours() * 60 + now.getMinutes() + 60 : 0;
            const previous = time.value;
            time.textContent = '';
            for (let t = toMin(OPEN.start); t <= toMin(OPEN.end); t += OPEN.step) {
                if (t < earliest) continue;
                const v = `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
                time.add(new Option(v, v, false, v === previous));
            }
            if (!time.options.length) time.add(new Option('Нет свободного времени', '', true, true));
            if (!previous && time.querySelector('option[value="19:00"]')) time.value = '19:00';
        }

        const today = new Date();
        date.min = localDate(today);
        date.value = localDate(today);
        if (today.getHours() >= 21) { const t = new Date(today); t.setDate(t.getDate() + 1); date.value = localDate(t); }
        fillSlots();
        date.addEventListener('change', fillSlots);
        form.addEventListener('input', () => [date, time, name, phone].forEach((f) => f.setCustomValidity('')));

        form.addEventListener('submit', (event) => {
            event.preventDefault();
            const digits = phone.value.replace(/\D/g, '');
            if (!date.value || date.value < localDate(new Date())) date.setCustomValidity('Выберите дату не раньше сегодняшней.');
            if (!time.value) time.setCustomValidity('На эту дату нет свободного времени — выберите другой день.');
            if (!name.value.trim()) name.setCustomValidity('Введите имя.');
            if (!/^\+?[\d().\s-]+$/.test(phone.value.trim()) || digits.length < 7 || digits.length > 15) phone.setCustomValidity('Введите номер телефона: от 7 до 15 цифр.');
            if (!form.reportValidity()) return;
            const chosen = new Date(`${date.value}T${time.value}`);
            const pretty = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' }).format(chosen);
            done.querySelector('.done-title').textContent = `Спасибо, ${name.value.trim()}!`;
            done.querySelector('.done-text').textContent = `${pretty}, ${time.value} · ${guests.selectedOptions[0].textContent}. Администратор перезвонит в течение 15 минут, чтобы подтвердить бронь.`;
            form.hidden = true;
            done.hidden = false;
            if (animate) window.gsap.from(done, { y: 30, autoAlpha: 0, duration: 1, ease: 'expo.out' });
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
    }

    /* ── 3D-сцена: только по HTTP и при поддержке WebGL2 ── */
    function loadScene() {
        if (!['http:', 'https:'].includes(location.protocol) || !('WebGL2RenderingContext' in window)) return;
        const scene = document.querySelector('#scene');
        const motion = document.querySelector('.motion');
        const start = () => import('./scene.mjs')
            .then(({ startScene }) => startScene(scene, motion, reduced))
            .catch(() => { scene.classList.remove('is-live'); motion.hidden = true; });
        if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 700 });
        else setTimeout(start, 0);
    }
})();
