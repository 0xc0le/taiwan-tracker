// Shared by all four sites: the menu, the footer and the light or dark choice. Keep the copies identical.
(() => {
  const HOME = 'monitoringsituations.xyz', SITES = [['', 'All', `https://${HOME}/`], ['cuba', 'Cuba', `https://cuba.${HOME}/`], ['mideast', 'Middle East', `https://middleeast.${HOME}/`], ['taiwan', 'Taiwan', `https://taiwan.${HOME}/`]];
  const root = document.documentElement, saved = /(?:^|; )theme=(dark|light)/.exec(document.cookie)?.[1];
  if (saved) root.dataset.theme = saved;
  // A choice made on one site carries over to the others.
  new MutationObserver(() => { const t = root.dataset.theme; if (t) document.cookie = `theme=${t}; path=/; max-age=31536000; SameSite=Lax` + (location.hostname.endsWith(HOME) ? `; domain=.${HOME}; Secure` : ''); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  addEventListener('DOMContentLoaded', () => {
    const at = root.dataset.site || '', nav = document.getElementById('sites');
    if (nav) nav.innerHTML = SITES.map(([id, name, url]) => `<a href="${url}"${id === at ? ' aria-current="page"' : ''}>${name}</a>`).join('');
    const foot = document.createElement('footer'); foot.className = 'site';
    foot.innerHTML = '<p>An independent project, not an official source. It can lag fast-moving events, so don’t rely on it for safety or flight planning.</p><p><a href="https://t.me/monitoringsituationsxyz">Telegram alerts</a></p>';
    document.body.append(foot);
  });
})();
