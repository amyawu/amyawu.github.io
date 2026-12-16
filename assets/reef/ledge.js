(() => {
  const shelf = document.querySelector('.demo-shelf');
  if (!shelf || shelf.querySelector('.orb')) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let pending = null;
  let timer;

  // Without this enhancement the artwork and caption form one ordinary link.
  const controls = new Map();
  for (const link of shelf.querySelectorAll('.direct')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'orb';
    button.style.setProperty('--float-time', `${4 + Math.random() * 3}s`);
    button.style.setProperty('--float-phase', `${-Math.random() * 12}s`);
    button.style.setProperty('--float-x', `${Math.random() * 8 - 4}px`);
    button.append(link.querySelector('.float'));
    link.before(button);
    controls.set(button, { link, name: link.querySelector('strong').textContent });
  }
  const status = document.createElement('span');
  status.className = 'sr-only';
  status.setAttribute('role', 'status');
  shelf.append(status);

  function describe(button, project) {
    const left = Number(button.dataset.remaining);
    button.dataset.hint = `${left} ${left === 1 ? 'press' : 'presses'} left`;
    const message = left ? `${project.name} bubble, ${button.dataset.hint} to open` : `Opening ${project.name}`;
    button.setAttribute('aria-label', message);
    return message;
  }

  function reset() {
    clearTimeout(timer);
    pending = null;
    status.textContent = '';
    for (const [button, project] of controls) {
      button.classList.remove('held', 'done');
      button.style.removeProperty('--charge');
      project.total = 2 + Math.floor(Math.random() * 4);
      button.dataset.remaining = project.total;
      describe(button, project);
    }
  }
  reset();
  window.addEventListener('pagehide', reset);
  window.addEventListener('pageshow', event => { if (event.persisted) reset(); });

  shelf.addEventListener('keydown', event => {
    if (controls.has(event.target) && event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
  });
  shelf.addEventListener('click', event => {
    const button = event.target.closest('.orb');
    const project = controls.get(button);
    if (!project || pending || event.defaultPrevented || event.button !== 0) return;
    const left = --button.dataset.remaining;
    button.style.setProperty('--charge', 1 - left / project.total);
    button.classList.add('held');
    status.textContent = describe(button, project);
    if (left) return;

    pending = project.link;
    button.classList.add('done');
    if (reduced.matches || document.querySelector('#ocean.is-static, #ocean.is-paused')) {
      location.assign(pending.href);
      return;
    }
    // Keep navigation independent of animation events (including interrupted motion).
    timer = setTimeout(() => location.assign(pending.href), 760);
  });
})();
