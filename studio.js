const root = document.documentElement;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const css = getComputedStyle(root);
const duration = name => parseFloat(css.getPropertyValue(`--duration-${name}`));
const ease = css.getPropertyValue('--ease-premium').trim();
const wrapIndex = (index, count) => (index % count + count) % count;

// Enhancement is opt-in: browsers without the required APIs keep the static page and direct links.
if ('IntersectionObserver' in window && 'showModal' in HTMLDialogElement.prototype) {
    initReveals();
    initHeader();
    initPortraits();
    initDialogs();
    initServices();
    initGallery();
    initQuestions();
    root.classList.add('ready');
}

function initReveals() {
    document.querySelectorAll('[data-stagger]').forEach(group => {
        group.querySelectorAll('[data-reveal]').forEach((el, i) => el.style.setProperty('--order', i % 4));
    });
    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const el = entry.target;
            el.classList.add('revealed');
            observer.unobserve(el);
            // Restore hover transitions and remove the temporary mask after the entrance.
            el.addEventListener('transitionend', function restore(event) {
                if (event.target !== el || event.propertyName !== (el.dataset.reveal === 'mask' ? 'clip-path' : 'opacity')) return;
                el.removeAttribute('data-reveal');
                el.removeEventListener('transitionend', restore);
            });
        }
    }, { rootMargin: '0px 0px -4% 0px' });
    document.querySelectorAll('[data-reveal]').forEach(el => observer.observe(el));
}

function initHeader() {
    const header = document.querySelector('.site-header');
    const menu = header.querySelector('.menu-toggle');
    const links = [...header.querySelectorAll('nav a')];
    const sections = links.map(link => document.querySelector(link.hash));
    const hero = document.querySelector('.hero');
    const contact = document.querySelector('.contact');
    const gallery = document.querySelector('.gallery');
    const shadow = document.querySelector('.foliage');
    const floating = document.querySelector('.floating');
    const setOpen = open => {
        menu.setAttribute('aria-expanded', open);
        menu.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    };
    const isOpen = () => menu.getAttribute('aria-expanded') === 'true';
    menu.addEventListener('click', () => setOpen(!isOpen()));
    document.addEventListener('click', event => {
        if (!menu.contains(event.target) && isOpen()) setOpen(false);
    });
    header.addEventListener('focusout', event => {
        if (isOpen() && !header.contains(event.relatedTarget)) setOpen(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && isOpen()) {
            setOpen(false);
            menu.focus();
        }
    });
    matchMedia('(min-width: 960px)').addEventListener('change', () => setOpen(false));

    let pending = false;
    let current;
    function update() {
        pending = false;
        const marker = header.offsetHeight + innerHeight * .18;
        const heroEnd = hero.getBoundingClientRect().bottom;
        const contactTop = contact.getBoundingClientRect().top;
        const galleryBox = gallery.getBoundingClientRect();
        const coversPhoto = innerWidth < 1121 && galleryBox.top < innerHeight && galleryBox.bottom > innerHeight - 90;
        const next = links.find((_, index) => {
            const box = sections[index].getBoundingClientRect();
            return box.top <= marker && box.bottom > marker;
        });
        if (next !== current) {
            current?.removeAttribute('aria-current');
            next?.setAttribute('aria-current', 'location');
            current = next;
        }
        root.classList.toggle('scrolled', scrollY > 12);
        floating.classList.toggle('visible', heroEnd < marker && contactTop > innerHeight * .9 && !coversPhoto);
        if (heroEnd > 0 && !reducedMotion.matches) {
            shadow.style.transform = `translateY(${Math.min(scrollY * .065, 40)}px)`;
        }
    }
    function queueUpdate() {
        if (!pending) requestAnimationFrame(update);
        pending = true;
    }
    window.addEventListener('scroll', queueUpdate, { passive: true });
    window.addEventListener('resize', queueUpdate);
    window.addEventListener('load', queueUpdate);
    update();
}

function bindArrows(container, step) {
    container.querySelector('.previous').addEventListener('click', () => step(-1));
    container.querySelector('.next').addEventListener('click', () => step(1));
    container.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            step(event.key === 'ArrowLeft' ? -1 : 1);
        }
    });
}

function bindSwipe(container, step) {
    let start;
    container.addEventListener('touchstart', event => {
        start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    container.addEventListener('touchend', event => {
        if (!start) return;
        const x = start.clientX - event.changedTouches[0].clientX;
        const y = start.clientY - event.changedTouches[0].clientY;
        if (Math.abs(x) > Math.max(48, Math.abs(y) * 1.4)) step(Math.sign(x));
        start = null;
    }, { passive: true });
}

function initPortraits() {
    const container = document.querySelector('.hero-images');
    const images = [...container.querySelectorAll('img')];
    const counter = container.querySelector('.counter span');
    const status = container.querySelector('[role=status]');
    let index = 0;
    function step(delta) {
        index = wrapIndex(index + delta, images.length);
        images.forEach((image, i) => {
            image.classList.toggle('current', index === i);
            image.setAttribute('aria-hidden', index !== i);
        });
        counter.textContent = String(index + 1).padStart(2, '0');
        container.style.setProperty('--slide', `${index * 100}%`);
        status.textContent = `${index + 1} de ${images.length}: ${images[index].alt}`;
    }
    bindArrows(container, step);
    bindSwipe(container, step);
}

function closeDialog(dialog) {
    if (dialog.classList.contains('closing')) return;
    function finish() {
        dialog.close();
        dialog.classList.remove('closing');
    }
    if (reducedMotion.matches) return finish();
    dialog.classList.add('closing');
    setTimeout(finish, duration('fast'));
}

function openFrom(link, dialog, prepare) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-controls', dialog.id);
    link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        prepare?.();
        root.style.setProperty('--scrollbar-width', `${innerWidth - root.clientWidth}px`);
        dialog.showModal();
        dialog.scrollTop = 0;
    });
}

function initDialogs() {
    document.querySelectorAll('dialog').forEach(dialog => {
        dialog.querySelector('.close').addEventListener('click', () => closeDialog(dialog));
        dialog.addEventListener('cancel', event => {
            event.preventDefault();
            closeDialog(dialog);
        });
        dialog.addEventListener('click', event => {
            if (event.target !== dialog) return;
            const box = dialog.getBoundingClientRect();
            if (dialog.id === 'viewer' || event.clientX < box.left || event.clientX > box.right ||
                event.clientY < box.top || event.clientY > box.bottom) closeDialog(dialog);
        });
    });
    openFrom(document.querySelector('#openReviews'), document.querySelector('#reviewsModal'));
}

function initServices() {
    const section = document.querySelector('.work');
    const track = section.querySelector('.services');
    const progress = section.querySelector('.rail i');
    const cards = [...track.children];
    const modal = section.querySelector('dialog');
    for (const card of cards) {
        const link = card.querySelector('a');
        openFrom(link, modal, () => {
            const image = card.querySelector('img').cloneNode();
            image.loading = 'eager';
            modal.querySelector('.service-photo').replaceChildren(image);
            modal.querySelector('h2').textContent = link.textContent;
            const description = [...card.querySelectorAll('p')].map(p => p.cloneNode(true));
            modal.querySelector('.service-description').replaceChildren(...description);
            modal.querySelector('a').href = link.href;
        });
    }

    const toggle = section.querySelector('.autoplay');
    const msPerCard = 18000;
    const glideDuration = duration('reveal');
    const count = cards.length;
    let position = 0;
    let stride, columns, edge, frame, lastTime, move, drag;
    let visible = false;
    let paused = false;
    let hovering = false;
    let focused = false;

    // Recycle each original card only while it is entirely outside the viewport.
    // Using card units keeps the same place across responsive layout changes.
    function render(value) {
        position = wrapIndex(value, count);
        cards.forEach((card, i) => {
            const slot = wrapIndex(i - position + edge, count) - edge;
            card.style.translate = `${(slot - i) * stride}px 0`;
        });
        progress.style.transform = `translateX(${position / count * 100}%)`;
    }

    function measure() {
        const style = getComputedStyle(track);
        columns = Number(style.getPropertyValue('--columns'));
        stride = cards[0].getBoundingClientRect().width + parseFloat(style.columnGap);
        // Mobile gutters also show a sliver of the neighboring card.
        edge = (count - columns + 1) / 2;
        progress.style.setProperty('--coverage', `${columns / count * 100}%`);
        render(position);
    }

    const canPlay = () => !paused && !hovering && !focused && !reducedMotion.matches;
    function schedule() {
        if (frame || !visible || drag || modal.open) return;
        if (!move && !canPlay()) return;
        frame = requestAnimationFrame(tick);
    }

    function tick(time) {
        frame = null;
        if (!visible || drag || modal.open) return;
        if (move) {
            const t = Math.max(0, Math.min(1, (time - move.start) / glideDuration));
            render(move.from + (move.to - move.from) * (1 - (1 - t) ** 4));
            if (t === 1) move = null;
        } else if (canPlay()) {
            render(position + Math.max(0, Math.min(time - lastTime, 50)) / msPerCard);
        }
        lastTime = time;
        schedule();
    }

    function glide(to) {
        if (reducedMotion.matches) return render(to);
        move = { from: position, to, start: performance.now() };
        schedule();
    }

    measure();
    new ResizeObserver(measure).observe(track);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) {
            cards.forEach(card => { card.querySelector('img').loading = 'eager'; });
            lastTime = performance.now();
            schedule();
        }
    }).observe(track);

    bindArrows(section.querySelector('.arrows'), delta => glide(Math.round(position) + delta));
    toggle.addEventListener('click', () => {
        paused = !paused;
        toggle.classList.toggle('paused', paused);
        toggle.setAttribute('aria-label', `${paused ? 'Retomar' : 'Pausar'} carrossel de especialidades`);
        schedule();
    });
    reducedMotion.addEventListener('change', () => {
        move = null;
        if (reducedMotion.matches) render(Math.round(position));
        schedule();
    });
    modal.addEventListener('close', schedule);
    track.addEventListener('pointerenter', event => { hovering = event.pointerType === 'mouse'; });
    track.addEventListener('pointerleave', () => {
        hovering = false;
        schedule();
    });
    track.addEventListener('focusin', event => {
        focused = event.target.matches(':focus-visible');
        if (!focused) return;
        move = null;
        const index = cards.indexOf(event.target.closest('.service-card'));
        if (wrapIndex(index - position, count) > columns - 1) render(index);
    });
    track.addEventListener('focusout', () => {
        focused = false;
        schedule();
    });
    track.addEventListener('wheel', event => {
        if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || event.ctrlKey) return;
        event.preventDefault();
        move = null;
        render(position + event.deltaX / stride);
    }, { passive: false });

    // Capture only horizontal drags, leaving taps and vertical page scrolling native.
    track.addEventListener('dragstart', event => event.preventDefault());
    track.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        move = null;
        drag = { id: event.pointerId, x: event.clientX, from: position };
    });
    track.addEventListener('pointermove', event => {
        if (event.pointerId !== drag?.id) return;
        const distance = drag.x - event.clientX;
        if (!drag.active && Math.abs(distance) < 7) return;
        if (!drag.active) {
            drag.active = true;
            track.setPointerCapture(event.pointerId);
            track.classList.add('dragging');
        }
        render(drag.from + distance / stride);
    });
    function release(event) {
        if (event.pointerId !== drag?.id) return;
        const dragged = drag.active;
        drag = null;
        track.classList.remove('dragging');
        if (dragged) glide(Math.round(position));
        else schedule();
    }
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
}

function initGallery() {
    const items = [...document.querySelectorAll('.gallery-item')];
    const viewer = document.querySelector('#viewer');
    const frame = viewer.querySelector('.viewer-image');
    const comparison = viewer.querySelector('.comparison');
    const label = viewer.querySelector('[role=status]');
    let index;
    function setMode(mode) {
        const thumb = items[index].querySelector('img');
        const ratio = Number(thumb.getAttribute('width')) / Number(thumb.getAttribute('height'));
        frame.style.setProperty('--ratio', mode === 'both' ? ratio : ratio * 2);
        frame.dataset.mode = mode;
        for (const button of comparison.children) {
            button.setAttribute('aria-pressed', button.dataset.mode === mode);
        }
    }
    function show(i) {
        index = wrapIndex(i, items.length);
        const item = items[index];
        const img = new Image();
        img.alt = item.querySelector('img').alt;
        img.src = item.href;
        frame.replaceChildren(img);
        label.textContent = `${index + 1} / ${items.length}  ·  ${item.textContent.trim()}`;
        if (comparison.contains(document.activeElement)) viewer.querySelector('.next').focus();
        comparison.hidden = !item.hasAttribute('data-pair');
        setMode('both');
        if (!reducedMotion.matches) {
            img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duration('slow'), easing: ease });
        }
    }
    comparison.addEventListener('click', event => {
        if (event.target.dataset.mode) setMode(event.target.dataset.mode);
    });
    items.forEach((item, i) => openFrom(item, viewer, () => show(i)));
    bindArrows(viewer, delta => show(index + delta));
    bindSwipe(viewer, delta => show(index + delta));
}

function initQuestions() {
    for (const item of document.querySelectorAll('.questions details')) {
        const summary = item.querySelector('summary');
        const answer = item.querySelector('p');
        let motion;
        let expanded = item.open;
        summary.addEventListener('click', event => {
            if (reducedMotion.matches) return;
            event.preventDefault();
            if (!motion) expanded = item.open;
            expanded = !expanded;
            const from = item.offsetHeight;
            motion?.cancel();
            item.open = true;
            const to = expanded ? item.offsetHeight : item.offsetHeight - answer.offsetHeight;
            item.style.overflow = 'clip';
            motion = item.animate([{ height: `${from}px` }, { height: `${to}px` }], {
                duration: duration('normal'), easing: ease
            });
            motion.onfinish = () => {
                item.open = expanded;
                item.style.overflow = '';
                motion = null;
            };
        });
    }
}
