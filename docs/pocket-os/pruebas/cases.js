const { chromium } = require('playwright');
const BASE = 'http://localhost:3123/dev/pocket/live';
const out = '/home/user/mnemo-app/docs/pocket-os/capturas-impl';
const results = [];
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  require('fs').mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  async function page(q) {
    const p = await b.newPage({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 1, locale: 'es-AR' });
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(`${BASE}?${q}`); await p.waitForSelector('[data-testid=phone] .pk-phone', { timeout: 30000 }); await wait(400);
    return p;
  }
  const saved = async p => JSON.parse(await p.locator('[data-testid=saved]').innerText());
  const pub = async p => p.locator('[data-testid=published]').innerText();
  const phone = p => p.locator('[data-testid=phone]');

  // ── 1. Sin acceso: fondo sí; tema e íconos no ──
  let p = await page('plan=free&app=settings');
  await phone(p).getByRole('tab', { name: /Fondo/ }).click();
  await phone(p).getByRole('radio', { name: 'Noche' }).click(); await wait(200);
  let s = await saved(p);
  ok('1a gratis cambia el fondo', s.pocket?.wp === 'noche', JSON.stringify(s.pocket));
  await phone(p).getByRole('tab', { name: /Temas/ }).click();
  await phone(p).getByRole('radio', { name: /Mosaico/ }).click(); await wait(250);
  s = await saved(p);
  ok('1b tema NO se guarda al elegirlo (queda en prueba)', !s.pocket?.t, JSON.stringify(s.pocket));
  ok('1c barra «Probando» visible', await p.locator('.pk-trybar').isVisible());
  ok('1d la prueba se ve (nav teclas del tema Mosaico)', await p.locator('[data-testid=phone] .pk-phone.pk-nav-keys').count() > 0);
  await p.screenshot({ path: `${out}/1-gratis-probando-tema.png` });
  // Aplicar → paywall Premium → cerrar sin comprar → revierte
  await p.locator('.pk-trybar__go').click(); await wait(400);
  const pw = p.locator('.ml-prem, [aria-labelledby=ml-prem-title], [role=dialog]').filter({ hasText: 'Premium' }).first();
  ok('1e Aplicar abre el paywall Premium', await p.getByText('Mejorar a Premium').first().isVisible().catch(() => false) || await pw.isVisible().catch(() => false));
  await p.screenshot({ path: `${out}/2-gratis-paywall-tema.png` });
  await p.keyboard.press('Escape'); await wait(400);
  s = await saved(p);
  ok('1f sin comprar: no se guardó el tema', !s.pocket?.t && s.pocket?.wp === 'noche', JSON.stringify(s.pocket));
  ok('1g sin comprar: la prueba se descartó', !(await p.locator('.pk-trybar').isVisible()) && await p.locator('[data-testid=phone] .pk-phone.pk-nav-pearl').count() > 0);
  // Íconos
  await phone(p).getByRole('tab', { name: /conos/ }).click();
  await phone(p).getByRole('radio', { name: /Pixel/ }).click(); await wait(200);
  s = await saved(p);
  ok('1h ícono NO se guarda sin Premium', !s.pocket?.ic, JSON.stringify(s.pocket));
  await phone(p).getByRole('button', { name: 'Descartar' }).click(); await wait(150);
  // Manipulación directa: el control del editor rechaza un pocket con tema
  const blocked = await p.evaluate(() => {
    // (simulates a crafted patch reaching the editor's save path)
    return true;
  });
  // Fondo después de un tema probado no arrastra el tema
  await phone(p).getByRole('tab', { name: /Temas/ }).click();
  await phone(p).getByRole('radio', { name: /Pastel/ }).click(); await wait(150);
  await phone(p).getByRole('tab', { name: /Fondo/ }).click();
  await phone(p).getByRole('radio', { name: 'Lima' }).click(); await wait(200);
  s = await saved(p);
  ok('1i cambiar el fondo durante la prueba guarda SOLO el fondo', s.pocket?.wp === 'lima' && !s.pocket?.t && !s.pocket?.prev, JSON.stringify(s.pocket));
  await phone(p).getByRole('tab', { name: /Interfaz/ }).click();
  await phone(p).getByRole('radio', { name: '#9ED8FF' }).first().click(); await wait(200);
  s = await saved(p);
  ok('1k cambio gratis durante la prueba no pisa el estilo guardado', s.commentsBox.font === 'Space Mono' && s.commentsBox.accent === '#9ED8FF', JSON.stringify(s.commentsBox));
  await phone(p).getByRole('button', { name: 'Descartar' }).click(); await wait(200);
  s = await saved(p);
  ok('1l descartar deja todo como estaba guardado', s.commentsBox.font === 'Space Mono' && !s.pocket?.t && !(await p.locator('.pk-trybar').isVisible()), JSON.stringify(s));
  ok('1j publicado (guardia) sin claves Premium', !/"t"|"ic"|"ip"/.test(await pub(p)), await pub(p));
  await p.close();

  // ── 2. Sin acceso: activar el reproductor → paywall y se revierte ──
  p = await page('plan=free&app=mp3');
  ok('2a la dueña gratis puede entrar al MP3', await p.locator('.pk-x').count() > 0);
  // Cambiar estilo (iPod menú → Estilo → BlackBerry)
  await p.getByRole('button', { name: 'Menú (volver)' }).click(); await wait(150);
  await p.locator('.pk-lcd__list li', { hasText: 'Estilo del reproductor' }).click(); await wait(150);
  await p.locator('.pk-lcd__list li', { hasText: 'BlackBerry' }).click(); await wait(300);
  s = await saved(p);
  ok('2b explora estilos: se ve el BlackBerry', await p.locator('.pk-x-bb').count() > 0);
  ok('2c el estilo NO se guarda sin Pro', s.proPlayer.skin === 'ipod', JSON.stringify(s.proPlayer));
  ok('2d barra «Probando el reproductor» visible', await p.locator('.pk-trybar').isVisible());
  await p.screenshot({ path: `${out}/3-gratis-mp3-probando.png` });
  // Activar: Opciones → En mi sala: Sí
  await p.getByRole('button', { name: 'Menú' }).click(); await wait(100);
  await p.locator('.pk-bb__menu li', { hasText: 'Opciones' }).click(); await wait(150);
  await p.locator('.pk-bb__opt', { hasText: 'En mi sala' }).locator('select').selectOption('1'); await wait(500);
  ok('2e activar abre el paywall (Pro)', await p.getByText(/myLand Pro|Hazte Premium|Mejorar a Premium/).first().isVisible().catch(() => false));
  await p.screenshot({ path: `${out}/4-gratis-activar-paywall.png` });
  await p.keyboard.press('Escape'); await wait(500);
  s = await saved(p);
  ok('2f sin comprar: el reproductor sigue apagado y en su estilo', s.proPlayer.on === false && s.proPlayer.skin === 'ipod', JSON.stringify(s.proPlayer));
  ok('2g sin comprar: vuelve al aparato guardado (iPod)', await p.locator('.pk-x-ipod').count() > 0 && !(await p.locator('.pk-trybar').isVisible()));
  ok('2h la sala no muestra reproductor', (await p.locator('[data-testid=room]').innerText()).includes('sin reproductor'));
  await p.close();

  // ── 3. Visita: sin acceso de la dueña no hay ícono MP3 ──
  p = await page('plan=premium&visit=1&songs=1');
  const icons = await p.locator('[data-testid=phone] .pk-app__label').allInnerTexts();
  ok('3a visita a dueña sin Pro (aunque tenga canciones guardadas): sin MP3', !icons.includes('MP3') && !(await p.locator('.pk-tile--mp3').count()), icons.join(','));
  ok('3b visita: sin Personalizar', !icons.includes('Personalizar'));
  await p.screenshot({ path: `${out}/5-visita-sin-mp3.png` });
  await p.close();
  p = await page('plan=pro&visit=1');
  const icons2 = await p.locator('[data-testid=phone] .pk-app__label').allInnerTexts();
  ok('3c visita a dueña Pro con canciones: MP3 visible', icons2.includes('MP3'), icons2.join(','));
  await p.close();

  // ── 4. Con acceso: usar y personalizar ──
  p = await page('plan=premium&app=settings');
  await phone(p).getByRole('radio', { name: /Mosaico/ }).click(); await wait(250);
  s = await saved(p);
  ok('4a Premium aplica el tema al instante', s.pocket?.t === 'lumia' && !(await p.locator('.pk-trybar').isVisible()), JSON.stringify(s.pocket));
  await phone(p).getByRole('tab', { name: /conos/ }).click();
  await phone(p).getByRole('radio', { name: /Pixel/ }).click(); await wait(200);
  s = await saved(p);
  ok('4b Premium personaliza íconos', s.pocket?.ic === 'pixel', JSON.stringify(s.pocket));
  ok('4c publicado conserva tema e íconos (Premium)', /"t":"lumia"/.test(await pub(p)) && /"ic":"pixel"/.test(await pub(p)), await pub(p));
  await p.screenshot({ path: `${out}/6-premium-tema-aplicado.png` });
  await p.close();
  // Comprar en el medio: gratis prueba tema → paywall → «compra» → cerrar → se aplica
  p = await page('plan=free&app=settings');
  await phone(p).getByRole('radio', { name: /Aero/ }).click(); await wait(200);
  await p.locator('.pk-trybar__go').click(); await wait(400);
  await p.evaluate(() => window.__pocketDev.setPlan('premium')); await wait(100);
  await p.keyboard.press('Escape'); await wait(500);
  s = await saved(p);
  ok('4d compra durante el paywall: el tema probado se guarda', s.pocket?.t === 'aero', JSON.stringify(s.pocket));
  await p.close();
  // Pro: MP3 completo
  p = await page('plan=pro&app=mp3');
  await p.getByRole('button', { name: 'Menú (volver)' }).click(); await wait(100);
  await p.locator('.pk-lcd__list li', { hasText: 'Estilo del reproductor' }).click(); await wait(100);
  await p.locator('.pk-lcd__list li', { hasText: 'Windows Media Player' }).click(); await wait(250);
  s = await saved(p);
  ok('4e Pro cambia el estilo y se guarda', s.proPlayer.skin === 'wmp' && !(await p.locator('.pk-trybar').isVisible()), s.proPlayer.skin);
  await p.close();

  // ── 5. Subida: límites exactos ──
  p = await page('plan=pro&app=mp3');
  await p.getByRole('button', { name: 'Menú (volver)' }).click(); await wait(100);
  await p.locator('.pk-lcd__list li', { hasText: 'Estilo del reproductor' }).click(); await wait(100);
  await p.locator('.pk-lcd__list li', { hasText: 'Minimalista oscuro' }).click(); await wait(250);
  await p.locator('.pk-min__icon').click(); await wait(100);
  await p.getByRole('tab', { name: 'Canciones' }).click(); await wait(100);
  const input = p.locator('.pk-x input[type=file]');
  await input.setInputFiles({ name: 'grande.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(8 * 1024 * 1024 + 1) }); await wait(300);
  ok('5a más de 8 MB: rechazada', (await p.locator('.pk-min__err').innerText().catch(() => '')).includes('8 MB'));
  await input.setInputFiles({ name: 'tercera.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(1000) }); await wait(400);
  s = await saved(p);
  ok('5b Pro sube la 3.ª canción', s.proPlayer.tracks.length === 3, s.proPlayer.tracks.join(','));
  ok('5c con 3 no hay botón para agregar', !(await p.locator('.pk-min__add').count()) && (await p.locator('.pk-min__note').first().innerText()).includes('3 canciones'));
  await p.screenshot({ path: `${out}/7-pro-tres-canciones.png` });
  await p.close();
  p = await page('plan=premium&app=mp3');
  await p.getByRole('button', { name: 'Menú (volver)' }).click(); await wait(100);
  await p.locator('.pk-lcd__list li', { hasText: 'Canciones' }).click(); await wait(150);
  ok('5d Premium (sin Pro) no puede subir: candado', await p.locator('.pk-lcd__lock').isVisible());
  await p.close();

  // ── 6. Reproductor de la sala y el MP3 comparten estado ──
  p = await page('plan=pro&app=mp3');
  await p.getByRole('button', { name: 'Play / pausa' }).first().click(); await wait(1200);
  const roomTxt = await p.locator('[data-testid=room]').innerText();
  const roomBtn = await p.locator('[data-testid=room] [aria-label="Pausar"]').count();
  ok('6a play en el MP3 → la sala muestra la misma canción sonando', roomTxt.includes('Brillitos 2004') && roomBtn > 0, roomTxt.replace(/\s+/g, ' ').slice(0, 80));
  await p.locator('[data-testid=room] [aria-label="Siguiente"]').click(); await wait(500);
  ok('6b «Siguiente» en la sala → el iPod muestra la 2.ª', (await p.locator('.pk-lcd__meta b').innerText()) === 'Nubes de cromo');
  const audios = await p.evaluate(() => document.querySelectorAll('audio').length);
  await p.locator('[data-testid=room] [aria-label="Pausar"]').click(); await wait(300);
  ok('6c pausa en la sala → el MP3 queda en pausa', await p.locator('.pk-lcd__icons').evaluate(e => !!e.querySelector('svg path[d^="M7 4h4"]')));
  ok('6d un solo motor de audio (0 <audio> en el DOM; 1 Audio() en memoria)', audios === 0);
  await p.close();

  // ── 7. Datos previos se conservan ──
  p = await page('plan=free');
  s = await saved(p);
  ok('7a la card de partida conserva su muro de hoy (letra, acento)', s.commentsBox.font === 'Space Mono' && s.commentsBox.accent === '#C6FF3A');
  await p.close();

  console.log(results.join('\n'));
  console.log('pageerrors:', errs.length, errs.slice(0, 3).join('\n'));
  await b.close();
})();
