/**
 * Pemapar Markdown ringan & selamat (XSS-safe) untuk jawapan AI dalam Panel Sisi,
 * menyokong pautan Markdown & URL boleh klik selamat (https/http sahaja)
 * serta penukar teks bersih untuk butang 'Salin Jawapan'.
 */

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

/**
 * Asingkan tanda baca penutup di hujung URL mentah (seperti titik atau kurungan luar)
 * supaya URL kekal sah dan teks di belakangnya tidak terpotong.
 */
function splitTrailingUrlPunctuation(rawUrl) {
  let url = rawUrl;
  let trailing = '';

  while (url.length > 0) {
    const lastChar = url[url.length - 1];
    if (/[.,;:!?'"\]]/.test(lastChar)) {
      trailing = lastChar + trailing;
      url = url.slice(0, -1);
      continue;
    }
    if (lastChar === ')') {
      const openCount = (url.match(/\(/g) || []).length;
      const closeCount = (url.match(/\)/g) || []).length;
      if (closeCount > openCount) {
        trailing = lastChar + trailing;
        url = url.slice(0, -1);
        continue;
      }
    }
    break;
  }

  return { url, trailing };
}

function applyBasicFormatting(escapedText) {
  let text = escapedText;

  // Tebal + condong (***teks***)
  text = text.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');

  // Tebal (**teks** atau __teks__)
  text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^\w])__(.+?)__(?=$|[^\w])/g, '$1<strong>$2</strong>');

  // Condong (*teks* atau _teks_) tanpa memecahkan snake_case
  text = text.replace(/(?<!\*)\*(?!\s)(.+?)(?<!\s)\*(?!\*)/g, '<em>$1</em>');
  text = text.replace(/(^|[^\w])_(?!\s)(.+?)(?<!\s)_(?=$|[^\w])/g, '$1<em>$2</em>');

  // Garis potong (~~teks~~)
  text = text.replace(/~~(.+?)~~/g, '<del>$1</del>');

  return text;
}

function formatInline(rawText) {
  const codeSpans = [];
  const linkTokens = [];
  let text = escapeHtml(rawText);

  // 1. Lindungi inline code supaya simbol * atau URL di dalamnya tidak diformat
  text = text.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeSpans.length;
    codeSpans.push(`<code class="md-inline-code">${code}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  // 2. Pautan Markdown [teks](https://...) yang selamat (http/https sahaja)
  text = text.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s<>"')]+(?:\([^\s<>"')]*\)[^\s<>"')]*)*)\)/g,
    (match, label, href) => {
      if (!isSafeHttpUrl(href)) return match;
      const idx = linkTokens.length;
      const formattedLabel = applyBasicFormatting(label);
      linkTokens.push(
        `<a class="md-link" href="${href}" target="_blank" rel="noopener noreferrer">${formattedLabel}</a>`
      );
      return `\u0000LINK${idx}\u0000`;
    }
  );

  // 3. Pautan mentah https://... atau http://...
  text = text.replace(
    /\b(https?:\/\/[^\s<>"]+)/g,
    (match) => {
      const { url, trailing } = splitTrailingUrlPunctuation(match);
      if (!isSafeHttpUrl(url)) return match;
      const idx = linkTokens.length;
      linkTokens.push(
        `<a class="md-link" href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`
      );
      return `\u0000LINK${idx}\u0000${trailing}`;
    }
  );

  // 4. Format teks tebal, condong & garis potong
  text = applyBasicFormatting(text);

  // 4b. Tukar tag <br> / <br/> yang selamat (sering dijana AI dalam jadual Markdown) kepada baris baharu sebenar
  text = text.replace(/&lt;br\s*\/?&gt;/gi, '<br />');

  // 5. Pulihkan pautan & inline code
  text = text.replace(/\u0000LINK(\d+)\u0000/g, (_, i) => linkTokens[Number(i)] || '');
  text = text.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeSpans[Number(i)] || '');

  return text;
}

function isTableSeparatorLine(line) {
  return /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(line);
}

function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  // Lindungi escaped pipe \| supaya tidak memecahkan sel jadual
  return trimmed
    .replace(/\\\|/g, '\u0000PIPE\u0000')
    .split('|')
    .map((cell) => cell.replace(/\u0000PIPE\u0000/g, '|').trim());
}

/**
 * Menukar teks Markdown daripada Gemini API kepada HTML terformat yang selamat.
 */
export function renderMarkdownToHtml(markdown) {
  if (!markdown) return '';

  const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Baris kosong
    if (!trimmed) {
      i += 1;
      continue;
    }

    // Blok kod (```lang ... ```)
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim().replace(/[^a-zA-Z0-9._+-]/g, '').slice(0, 24);
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // langkau penutup ```
      const rawCode = codeLines.join('\n');
      html.push(
        `<div class="md-code-wrap"><div class="md-code-bar"><span class="md-code-lang">${escapeHtml(lang || 'kod')}</span><button type="button" class="md-code-copy-btn">Salin Kod</button></div><pre class="md-code-block"><code>${escapeHtml(rawCode)}</code></pre></div>`
      );
      continue;
    }

    // Garis pemisah (---, ***, ___)
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      html.push('<hr class="md-hr" />');
      i += 1;
      continue;
    }

    // Tajuk (# hingga ######)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = Math.min(headingMatch[1].length, 4);
      const headingText = headingMatch[2].replace(/\s+#+\s*$/, '');
      html.push(
        `<h${level + 2} class="md-heading md-h${level}">${formatInline(headingText)}</h${level + 2}>`
      );
      i += 1;
      continue;
    }

    // Jadual Markdown (pipe table)
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(lines[i]);
      i += 2; // langkau baris header & pemisah
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }

      const thead = `<thead><tr>${headers
        .map((h) => `<th>${formatInline(h)}</th>`)
        .join('')}</tr></thead>`;
      const tbody = rows.length
        ? `<tbody>${rows
            .map(
              (r) =>
                `<tr>${headers
                  .map((_, colIdx) => `<td>${formatInline(r[colIdx] || '')}</td>`)
                  .join('')}</tr>`
            )
            .join('')}</tbody>`
        : '';

      html.push(
        `<div class="md-table-wrap"><table class="md-table">${thead}${tbody}</table></div>`
      );
      continue;
    }

    // Petikan (> ...)
    if (/^>\s?/.test(trimmed)) {
      const quoteLines = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      html.push(
        `<blockquote class="md-quote">${quoteLines
          .map((q) => formatInline(q))
          .join('<br />')}</blockquote>`
      );
      continue;
    }

    // Senarai tidak bernombor (*, -, •) termasuk kotak semak tugas (- [ ] / - [x])
    if (/^[-*•]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        const itemText = lines[i].trim().replace(/^[-*•]\s+/, '');
        const checkMatch = itemText.match(/^\[([ xX])\]\s+(.+)$/);
        if (checkMatch) {
          const checked = checkMatch[1].toLowerCase() === 'x';
          items.push(
            `<li class="md-task-item ${checked ? 'is-checked' : ''}"><span class="md-task-box" aria-hidden="true">${checked ? '✓' : ''}</span><span>${formatInline(checkMatch[2])}</span></li>`
          );
        } else {
          items.push(`<li>${formatInline(itemText)}</li>`);
        }
        i += 1;
      }
      html.push(`<ul class="md-list">${items.join('')}</ul>`);
      continue;
    }

    // Senarai bernombor (1. ..., 2. ...)
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        const itemText = lines[i].trim().replace(/^\d+[.)]\s+/, '');
        items.push(`<li>${formatInline(itemText)}</li>`);
        i += 1;
      }
      html.push(`<ol class="md-list md-ordered">${items.join('')}</ol>`);
      continue;
    }

    // Perenggan biasa
    const paraLines = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        cur.startsWith('```') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(cur) ||
        /^#{1,6}\s+/.test(cur) ||
        /^>\s?/.test(cur) ||
        /^[-*•]\s+/.test(cur) ||
        /^\d+[.)]\s+/.test(cur) ||
        (cur.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }

    if (paraLines.length > 0) {
      html.push(
        `<p class="md-p">${paraLines.map((l) => formatInline(l)).join('<br />')}</p>`
      );
    }
  }

  return html.join('');
}

/**
 * Menukar teks Markdown kepada teks biasa yang kemas (tanpa simbol ###, **, * mentah)
 * sambil mengekalkan URL pautan supaya lebih berguna bila pengguna klik 'Salin Jawapan'.
 */
export function markdownToCleanText(markdown) {
  if (!markdown) return '';

  return String(markdown)
    .replace(/\r\n?/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/```[^\n]*\n([\s\S]*?)```/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1 ($2)')
    .replace(/^\s*#{1,6}\s+(.+?)\s*#*\s*$/gm, '$1')
    .replace(/^\s*(-{3,}|\*{3,}|_{3,})\s*$/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/^\s*>\s?/gm, '')
    .replace(/\*\*\*(.+?)\*\*\*/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(^|[^\w])__(.+?)__(?=$|[^\w])/g, '$1$2')
    .replace(/(?<!\*)\*(?!\s)(.+?)(?<!\s)\*(?!\*)/g, '$1')
    .replace(/(^|[^\w])_(?!\s)(.+?)(?<!\s)_(?=$|[^\w])/g, '$1$2')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
