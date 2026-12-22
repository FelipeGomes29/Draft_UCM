import { PLAYERS } from '../data/players';

// Card de resultado em imagem (PNG 1080x1350, formato 4:5 bom para Stories/feed).
// Desenhado direto em <canvas>: não precisa de biblioteca nova.

const W = 1080;
const H = 1350;
const PAD = 64;
const C = {
  bg: '#0e1116', surface: '#171c24', border: '#2a323e',
  text: '#e8ecf2', muted: '#9aa6b5', accent: '#ff6b4a', gold: '#f5b83d',
};
const TIER = { Lendário: '#f5b83d', Épico: '#a78bfa', Raro: '#2dd4bf', Comum: '#94a3b8' };
const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';
const BODY = 'Inter, system-ui, sans-serif';
const BASE = import.meta.env?.BASE_URL ?? '/';
const imageOf = (p) => p.image_url || `${BASE}img/${p.id}.webp`;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitFont(ctx, text, maxW, size, min, weight, family) {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxW && s > min) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

function ellipsize(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t}…`;
}

function wrap(ctx, text, maxW, maxLines) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width <= maxW || !cur) cur = test;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = ellipsize(ctx, lines.slice(maxLines - 1).join(' '), maxW);
    return kept;
  }
  return lines;
}

// Carrega a arte; se falhar (arquivo ausente ou CORS), devolve null e o card usa o monograma.
function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCover(ctx, img, x, y, w, h) {
  const k = Math.max(w / img.width, h / img.height);
  const dw = img.width * k;
  const dh = img.height * k;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

async function loadFonts() {
  try {
    await Promise.all([
      document.fonts.load(`700 100px ${DISPLAY}`),
      document.fonts.load(`600 30px ${BODY}`),
      document.fonts.load(`400 30px ${BODY}`),
    ]);
  } catch { /* sem fonte, usa a de reserva */ }
}

export async function buildShareCard(room, showStats = true) {
  await loadFonts();
  const standings = room.standings ?? [];
  const champ = standings[0];
  const byId = new Map(room.members.map((m) => [m.id, m]));
  // O card mostra a equipe de quem está compartilhando; sem isso, a do campeão.
  const mine = byId.get(room.you) ?? byId.get(champ.id);
  const squad = (mine?.squad ?? []).map((id) => PLAYERS[id]).filter(Boolean);
  const imgs = await Promise.all(squad.map((p) => loadImage(imageOf(p))));

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.textBaseline = 'alphabetic';

  // Fundo
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, 800);
  glow.addColorStop(0, 'rgba(255,107,74,0.22)');
  glow.addColorStop(1, 'rgba(255,107,74,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 800);

  // Cabeçalho
  ctx.textAlign = 'left';
  ctx.fillStyle = C.accent;
  ctx.font = `700 36px ${DISPLAY}`;
  ctx.fillText('100 PRA CADA UCM', PAD, 104);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.muted;
  ctx.font = `600 30px ${BODY}`;
  ctx.fillText(`Sala ${room.code}`, W - PAD, 104);

  // Campeão
  ctx.textAlign = 'left';
  ctx.fillStyle = C.gold;
  ctx.font = `700 40px ${DISPLAY}`;
  ctx.fillText('CAMPEÃO', PAD, 196);
  ctx.fillStyle = C.text;
  fitFont(ctx, champ.name, W - PAD * 2, 124, 64, 700, DISPLAY);
  ctx.fillText(champ.name, PAD, 306);
  ctx.fillStyle = C.muted;
  ctx.font = `400 32px ${BODY}`;
  ctx.fillText(`${champ.points} pontos · ${champ.wins} ${champ.wins === 1 ? 'vitória' : 'vitórias'}`, PAD, 356);

  // Classificação (até 8 linhas)
  const rows = standings.slice(0, 8);
  const panelTop = 396;
  const rowH = 56;
  const panelH = 74 + rows.length * rowH;
  ctx.fillStyle = C.surface;
  roundRect(ctx, PAD, panelTop, W - PAD * 2, panelH, 20);
  ctx.fill();
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = C.muted;
  ctx.font = `700 28px ${DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.fillText('CLASSIFICAÇÃO', PAD + 32, panelTop + 46);
  ctx.textAlign = 'right';
  ctx.fillText('PTS', W - PAD - 32, panelTop + 46);

  rows.forEach((r, i) => {
    const y = panelTop + 74 + i * rowH;
    const isYou = r.id === room.you;
    if (isYou) {
      ctx.fillStyle = 'rgba(255,107,74,0.14)';
      roundRect(ctx, PAD + 12, y + 2, W - PAD * 2 - 24, rowH - 4, 12);
      ctx.fill();
    }
    const cy = y + rowH / 2 + 11;
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? C.gold : C.muted;
    ctx.font = `700 32px ${DISPLAY}`;
    ctx.fillText(`${i + 1}º`, PAD + 32, cy);
    ctx.fillStyle = C.text;
    ctx.font = `${isYou ? 600 : 400} 30px ${BODY}`;
    const label = `${r.name}${isYou ? ' (você)' : ''}`;
    ctx.fillText(ellipsize(ctx, label, W - PAD * 2 - 260), PAD + 104, cy);
    ctx.textAlign = 'right';
    ctx.font = `700 34px ${DISPLAY}`;
    ctx.fillText(String(r.points), W - PAD - 32, cy);
  });

  // Equipe de quem compartilha
  const squadLabelY = 980;
  ctx.textAlign = 'left';
  ctx.fillStyle = C.muted;
  ctx.font = `700 28px ${DISPLAY}`;
  const spent = mine ? room.config.budget - mine.budget : null;
  ctx.fillText(`EQUIPE DE ${(mine?.name ?? champ.name).toUpperCase()}`, PAD, squadLabelY);
  if (spent != null) {
    ctx.textAlign = 'right';
    ctx.font = `400 28px ${BODY}`;
    ctx.fillText(`Gastou R$ ${spent}`, W - PAD, squadLabelY);
  }

  const gap = 16;
  const n = Math.max(squad.length, 1);
  const cw = (W - PAD * 2 - gap * (n - 1)) / n;
  const ch = 250;
  const cardTop = squadLabelY + 26;
  squad.forEach((p, i) => {
    const x = PAD + i * (cw + gap);
    const color = TIER[p.tier] ?? C.muted;
    ctx.fillStyle = C.surface;
    roundRect(ctx, x, cardTop, cw, ch, 16);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();

    // arte ou monograma
    const ax = x + 12, ay = cardTop + 44, aw = cw - 24, ah = 110;
    ctx.save();
    roundRect(ctx, ax, ay, aw, ah, 10);
    ctx.clip();
    ctx.fillStyle = C.bg;
    ctx.fillRect(ax, ay, aw, ah);
    if (imgs[i]) drawCover(ctx, imgs[i], ax, ay, aw, ah);
    else {
      const ini = p.nome.split(/[\s-]+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
      ctx.fillStyle = color;
      ctx.font = `700 52px ${DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText(ini, x + cw / 2, ay + ah / 2 + 18);
    }
    ctx.restore();

    // topo: nota e raridade
    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    ctx.font = `700 30px ${DISPLAY}`;
    if (showStats) ctx.fillText(String(p.ovr), x + 14, cardTop + 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = color;
    ctx.font = `600 17px ${BODY}`;
    ctx.fillText(p.tier.toUpperCase(), x + cw - 14, cardTop + 32);

    // nome e preço
    ctx.textAlign = 'center';
    ctx.fillStyle = C.text;
    ctx.font = `600 20px ${BODY}`;
    wrap(ctx, p.nome, cw - 20, 2).forEach((line, li) => ctx.fillText(line, x + cw / 2, cardTop + 182 + li * 24));
    const paid = mine?.paid?.[p.id];
    ctx.fillStyle = C.muted;
    ctx.font = `700 24px ${DISPLAY}`;
    ctx.fillText(paid != null ? `R$ ${paid}` : 'Sobra', x + cw / 2, cardTop + ch - 12);
  });

  // Rodapé
  ctx.textAlign = 'center';
  ctx.fillStyle = C.muted;
  ctx.font = `400 26px ${BODY}`;
  ctx.fillText(location.host, W / 2, H - 40);

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Falha ao gerar a imagem'))), 'image/png');
  });
}

// Compartilha a imagem; se o aparelho não aceitar arquivo, baixa o PNG.
// Retorna 'shared' | 'downloaded' | 'cancelled'.
export async function shareResultImage(room, showStats = true) {
  const blob = await buildShareCard(room, showStats);
  const file = new File([blob], `draft-${room.code}.png`, { type: 'image/png' });
  const champ = room.standings[0];
  const text = `${champ.name} foi campeão da sala ${room.code} no Draft com ${champ.points} pontos.`;

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
      // qualquer outro erro: cai para o download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}