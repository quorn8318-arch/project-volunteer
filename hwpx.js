/* 인쇄용 화면(printPlan·printReport가 만든 HTML)을 한글 파일(HWPX)로 바꾼다.
   서식(글꼴·테두리)은 hwpx-tpl.js(선생님 양식에서 뽑은 것)를 쓴다. 선생님 화면에서만 불러온다. */
(function () {
  const T = () => window.HWPX_TPL;
  const MM = 283.465;                       // 1mm = 283.465 HWPUNIT
  const PAGE_W = 59528 - 4252 * 2;          // A4 폭 - 좌우 여백 15mm
  const TBL_W = PAGE_W - 200;
  // 글자 모양(charPr) · 문단 모양(paraPr) 번호: hwpx-tpl.js의 header.xml 기준
  const C = { cell: 20, cellB: 21, body: 22, h1: 23, h2: 24, topic: 25 };
  const P = { right: 29, h1: 30, body: 31, cellL: 32, cellC: 33 };
  const BF = { cell: 28, head: 29, none: 1 };

  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let uid = 1000;
  const id = () => String(++uid);

  function para(text, pp, cp, opt = {}) {
    const t = text === '' ? '<hp:t/>' : `<hp:t>${x(text)}</hp:t>`;
    return `<hp:p id="0" paraPrIDRef="${pp}" styleIDRef="0" pageBreak="${opt.br ? 1 : 0}" columnBreak="0" merged="0"><hp:run charPrIDRef="${cp}">${opt.pre || ''}${t}</hp:run></hp:p>`;
  }
  const objPara = (inner, pp, opt = {}) =>
    `<hp:p id="0" paraPrIDRef="${pp}" styleIDRef="0" pageBreak="${opt.br ? 1 : 0}" columnBreak="0" merged="0"><hp:run charPrIDRef="${C.body}">${inner}<hp:t/></hp:run></hp:p>`;

  /* 칸 안 글을 줄 단위로: <br>과 줄바꿈 문자를 나눈다 */
  function lines(el) {
    let s = '';
    (function walk(n) {
      n.childNodes.forEach(c => {
        if (c.nodeType === 3) s += c.nodeValue;
        else if (c.nodeName === 'BR') s += '\n';
        else if (c.nodeName === 'IMG') s += '';
        else walk(c);
      });
    })(el);
    s = s.replace(/\r/g, '');
    if (!el.classList.contains('pre')) s = s.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).join('\n');
    return s.replace(/^\n+|\n+$/g, '').split('\n');
  }

  /* 표: colgroup 비율로 칸 너비를 정하고, rowspan·colspan을 격자에 맞춰 HWPX 표로 */
  function table(tb, ctx, opt = {}) {
    const rows = [...tb.rows];
    const cols = [...tb.querySelectorAll('colgroup col')];
    let n = cols.length;
    const grid = [];                          // grid[r][c] = 차지한 칸
    const cells = [];
    rows.forEach((tr, r) => {
      grid[r] = grid[r] || [];
      let c = 0;
      [...tr.cells].forEach(td => {
        while (grid[r][c]) c++;
        const cs = td.colSpan || 1, rs = td.rowSpan || 1;
        for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) { (grid[r + i] = grid[r + i] || [])[c + j] = 1; }
        cells.push({ td, r, c, cs, rs });
        c += cs;
      });
      n = Math.max(n, c);
    });
    const rowCnt = rows.length;
    const totalW = opt.width || TBL_W;
    // 열 너비
    let w = new Array(n).fill(0), fixed = 0, free = 0;
    for (let i = 0; i < n; i++) {
      const st = cols[i] ? cols[i].getAttribute('style') || '' : '';
      const m = st.match(/width:\s*([\d.]+)(%|mm)/);
      if (m) { w[i] = m[2] === '%' ? totalW * m[1] / 100 : m[1] * MM; fixed += w[i]; } else free++;
    }
    if (opt.colW) w = opt.colW.slice(0, n), fixed = w.reduce((a, b) => a + b, 0), free = 0;
    const rest = Math.max(0, totalW - fixed);
    w = w.map(v => Math.round(v || rest / Math.max(1, free)));
    const rowH = r => opt.rowH ? opt.rowH(r) : 1300;
    const byRow = [];
    cells.forEach(cl => {
      const td = cl.td, isTh = td.tagName === 'TH';
      const cw = w.slice(cl.c, cl.c + cl.cs).reduce((a, b) => a + b, 0);
      const hm = (td.getAttribute('style') || '').match(/height:\s*([\d.]+)mm/);
      let ch = 0; for (let i = 0; i < cl.rs; i++) ch += rowH(cl.r + i);
      if (hm) ch = Math.max(ch, Math.round(hm[1] * MM));
      const center = isTh || td.classList.contains('c');
      const pp = center ? P.cellC : P.cellL, cp = isTh ? C.cellB : C.cell;
      let body;
      const imgs = [...td.querySelectorAll('img')];
      if (imgs.length) body = imgs.map(im => picPara(im, cw - 400, ctx)).join('') + lines(td).map(l => para(l, P.cellC, C.cell)).join('');
      else body = lines(td).map(l => para(l, pp, cp)).join('') || para('', pp, cp);
      const bf = opt.noBorder ? BF.none : isTh ? BF.head : BF.cell;
      (byRow[cl.r] = byRow[cl.r] || []).push(
        `<hp:tc name="" header="0" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="${bf}"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="${opt.vTop ? 'TOP' : 'CENTER'}" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${body}</hp:subList><hp:cellAddr colAddr="${cl.c}" rowAddr="${cl.r}"/><hp:cellSpan colSpan="${cl.cs}" rowSpan="${cl.rs}"/><hp:cellSz width="${cw}" height="${ch}"/><hp:cellMargin left="200" right="200" top="120" bottom="120"/></hp:tc>`);
    });
    let H = 0; for (let r = 0; r < rowCnt; r++) H += rowH(r);
    const W = w.reduce((a, b) => a + b, 0);
    const trs = [];
    for (let r = 0; r < rowCnt; r++) trs.push(`<hp:tr>${(byRow[r] || []).join('')}</hp:tr>`);
    return `<hp:tbl id="${id()}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="0" rowCnt="${rowCnt}" colCnt="${n}" cellSpacing="0" borderFillIDRef="${opt.noBorder ? BF.none : BF.cell}" noAdjust="0"><hp:sz width="${W}" widthRelTo="ABSOLUTE" height="${H}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:inMargin left="200" right="200" top="120" bottom="120"/>${trs.join('')}</hp:tbl>`;
  }

  /* 그림: data URL 사진을 BinData로 넣고 가로 maxW 안에 비율대로 */
  function picPara(im, maxW, ctx) {
    const pic = pictureXml(im, maxW, ctx);
    return pic ? objPara(pic, P.cellC) : '';
  }
  function pictureXml(im, maxW, ctx) {
    const src = im.getAttribute('src') || '';
    const m = src.match(/^data:image\/(jpe?g|png|gif|bmp);base64,(.+)$/i);
    if (!m) return '';
    const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
    const k = ctx.images.length + 1, ref = 'image' + k;
    ctx.images.push({ name: `BinData/${ref}.${ext}`, ref, ext, b64: m[2] });
    const nw = im.naturalWidth || 400, nh = im.naturalHeight || 300;
    let W = Math.round(maxW), H = Math.round(maxW * nh / nw);
    const maxH = ctx.maxPicH || Math.round(70 * MM);
    if (H > maxH) { H = maxH; W = Math.round(maxH * nw / nh); }
    return `<hp:pic id="${id()}" zOrder="0" numberingType="PICTURE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="${id()}" reverse="0"><hp:offset x="0" y="0"/><hp:orgSz width="${W}" height="${H}"/><hp:curSz width="0" height="0"/><hp:flip horizontal="0" vertical="0"/><hp:rotationInfo angle="0" centerX="0" centerY="0" rotateimage="1"/><hp:renderingInfo><hc:transMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/><hc:scaMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/><hc:rotMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/></hp:renderingInfo><hc:img binaryItemIDRef="${ref}" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/><hp:imgRect><hc:pt0 x="0" y="0"/><hc:pt1 x="${W}" y="0"/><hc:pt2 x="${W}" y="${H}"/><hc:pt3 x="0" y="${H}"/></hp:imgRect><hp:imgClip left="0" right="0" top="0" bottom="0"/><hp:inMargin left="0" right="0" top="0" bottom="0"/><hp:imgDim dimwidth="0" dimheight="0"/><hp:effects/><hp:sz width="${W}" widthRelTo="ABSOLUTE" height="${H}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:shapeComment>활동 사진</hp:shapeComment></hp:pic>`;
  }

  /* 사진 묶음(.pphotos): 테두리 없는 2열 표에 사진과 설명 */
  function photoGrid(el, ctx) {
    const figs = [...el.querySelectorAll('figure')];
    if (!figs.length) return '';
    const doc = el.ownerDocument, tb = doc.createElement('table');
    for (let i = 0; i < figs.length; i += 2) {
      const tr = tb.insertRow();
      [figs[i], figs[i + 1]].forEach(f => {
        const td = tr.insertCell(); td.className = 'c';
        if (f) { const im = f.querySelector('img'); if (im) td.appendChild(im.cloneNode()); const cap = f.querySelector('figcaption'); td.appendChild(doc.createTextNode(cap ? cap.textContent : '')); }
      });
    }
    const half = Math.round(TBL_W / 2);
    ctx.maxPicH = Math.round(62 * MM);
    return objPara(table(tb, ctx, { noBorder: 1, colW: [half, half], rowH: () => 1000 }), P.cellC);
  }

  /* .pg 한 장을 문단 목록으로 */
  function page(pg, ctx, first) {
    const out = [];
    const push = s => out.push(s);
    [...pg.children].forEach(el => {
      const cls = el.classList;
      if (cls.contains('ptopic')) push(para(el.textContent.trim(), P.body, C.topic));
      else if (el.tagName === 'TABLE' && cls.contains('sign')) {
        const w = [Math.round(9 * MM)].concat([1, 2, 3, 4].map(() => Math.round(19 * MM)));
        push(objPara(table(el, ctx, { width: w.reduce((a, b) => a + b, 0), colW: w, rowH: r => r ? Math.round(13 * MM) : 1300 }), P.right));
      }
      else if (el.tagName === 'H1') push(para(el.textContent.trim(), P.h1, C.h1));
      else if (cls.contains('sub')) push(para(el.textContent.trim(), P.h1, C.h2));
      else if (el.tagName === 'H2') push(para(el.textContent.trim(), P.body, C.h2));
      else if (el.tagName === 'TABLE') { push(objPara(table(el, ctx), P.body)); }
      else if (cls.contains('submit')) {
        [...el.children].forEach(c => {
          const t = c.textContent.trim();
          if (c.classList.contains('who')) push(para(t, P.right, C.body));
          else if (c.classList.contains('to')) push(para(t, P.h1, C.h1));
          else push(para(t, P.h1, C.body));
        });
      }
      else if (cls.contains('blk')) out.push(...page(el, ctx, true));
      else if (cls.contains('pphotos')) push(photoGrid(el, ctx));
      else if (el.textContent.trim()) push(para(el.textContent.trim(), P.body, C.body));
    });
    if (!first && out.length) out[0] = out[0].replace('pageBreak="0"', 'pageBreak="1"');
    return out;
  }

  /* ZIP(압축 안 함) */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let off = 0;
    files.forEach(f => {
      const name = enc.encode(f.name), data = f.bytes, crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    });
    const cdSize = central.reduce((a, b) => a + b.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cdSize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/hwp+zip' });
  }
  const b64bytes = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };

  /* 그림 XML(크기 W×H, BinData 이름 ref) */
  const picXml = (ref, W, H) => `<hp:pic id="${id()}" zOrder="0" numberingType="PICTURE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="${id()}" reverse="0"><hp:offset x="0" y="0"/><hp:orgSz width="${W}" height="${H}"/><hp:curSz width="0" height="0"/><hp:flip horizontal="0" vertical="0"/><hp:rotationInfo angle="0" centerX="0" centerY="0" rotateimage="1"/><hp:renderingInfo><hc:transMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/><hc:scaMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/><hc:rotMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/></hp:renderingInfo><hc:img binaryItemIDRef="${ref}" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/><hp:imgRect><hc:pt0 x="0" y="0"/><hc:pt1 x="${W}" y="0"/><hc:pt2 x="${W}" y="${H}"/><hc:pt3 x="0" y="${H}"/></hp:imgRect><hp:imgClip left="0" right="0" top="0" bottom="0"/><hp:inMargin left="0" right="0" top="0" bottom="0"/><hp:imgDim dimwidth="0" dimheight="0"/><hp:effects/><hp:sz width="${W}" widthRelTo="ABSOLUTE" height="${H}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:shapeComment>활동 사진</hp:shapeComment></hp:pic>`;

  function hpf(t, title, images) {
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    return t.hpfOpen + `<opf:metadata><opf:title>${x(title)}</opf:title><opf:language>ko</opf:language><opf:meta name="creator" content="text">프로젝트 봉사</opf:meta><opf:meta name="CreatedDate" content="text">${now}</opf:meta><opf:meta name="ModifiedDate" content="text">${now}</opf:meta></opf:metadata><opf:manifest><opf:item id="header" href="Contents/header.xml" media-type="application/xml"/>`
      + images.map(im => `<opf:item id="${im.ref}" href="${im.name}" media-type="image/${im.ext}" isEmbeded="1"/>`).join('')
      + `<opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/><opf:item id="settings" href="settings.xml" media-type="application/xml"/></opf:manifest><opf:spine><opf:itemref idref="header" linear="yes"/><opf:itemref idref="section0" linear="yes"/></opf:spine></opf:package>`;
  }
  function pack(t, header, section, title, images) {
    const enc = new TextEncoder(), s = v => enc.encode(v);
    return zip([
      { name: 'mimetype', bytes: s('application/hwp+zip') },
      { name: 'version.xml', bytes: s(t.version) },
      { name: 'Contents/header.xml', bytes: s(header) },
      ...images.map(im => ({ name: im.name, bytes: b64bytes(im.b64) })),
      { name: 'Contents/section0.xml', bytes: s(section) },
      { name: 'Preview/PrvText.txt', bytes: s(title) },
      { name: 'settings.xml', bytes: s(t.settings) },
      { name: 'META-INF/container.rdf', bytes: s(t.rdf) },
      { name: 'Contents/content.hpf', bytes: s(hpf(t, title, images)) },
      { name: 'META-INF/container.xml', bytes: s(t.container) },
      { name: 'META-INF/manifest.xml', bytes: s(t.manifest) },
    ]);
  }

  /* 「학생주도 프로젝트 봉사활동 운영 보고서 N차」 양식(표 하나)을 활동 기록마다 한 장씩 채운다.
     d.pages[] = { title, name, members, period, place, lines:[], photos:[{src, w, h, caption}], evals:[] }
     사진은 개수에 맞춰 한 줄에 1~3장씩 칸을 나누고, 줄마다 '사진 설명' 줄이 붙는다. */
  window.reportFormHwpx = function (d) {
    const t = T(), R = t.rep1;
    uid = 2000;
    const images = [];
    // 양식의 서식 번호(운영보고서-차시-양식.hwpx header.xml 기준)
    const BFt = 7, BFlab = 8, BFv = 5;
    const Ctitle = R.titleChar || 17, Clab = 7, Clab9 = 19, Cv = 11, Cc = 18;
    const label = 6700, sub = [5970, 5970, 5970, 5970, 5970, 5970];   // 표 너비 약 150mm
    const W = [label, ...sub];
    const P = (text, pp, cp) => `<hp:p id="0" paraPrIDRef="${pp}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${cp}">${text === '' ? '<hp:t/>' : `<hp:t>${x(text)}</hp:t>`}</hp:run></hp:p>`;
    const titles = (d.pages || []).map(g => g.title);
    // 글이 길면 한글이 칸을 늘리므로, 쪽 가운데 맞춤 계산에 쓸 높이를 어림한다(9pt 한 줄 ≈ 4.2mm)
    const textH = (lines, widthHU) => {
      const per = Math.max(10, Math.floor((widthHU - 1020) / MM / 3.4));
      const n = lines.reduce((a, l) => a + Math.max(1, Math.ceil(String(l).length / per)), 0);
      return Math.round(n * 4.6 * MM + 400);
    };
    const estH = [];
    const tables = (d.pages || []).map(g => {
      const rows = [], heights = []; let r = 0;
      const cell = (c, cs, h, bf, body, va = 'CENTER') => {
        const w = W.slice(c, c + cs).reduce((a, b) => a + b, 0);
        return `<hp:tc name="" header="0" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="${bf}"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="${va}" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${body}</hp:subList><hp:cellAddr colAddr="${c}" rowAddr="${r}"/><hp:cellSpan colSpan="${cs}" rowSpan="1"/><hp:cellSz width="${w}" height="${h}"/><hp:cellMargin left="510" right="510" top="141" bottom="141"/></hp:tc>`;
      };
      const row = (h, ...cells) => { rows.push(cells.join('')); heights.push(h); r++; };
      const lab = (text, h, cp = Clab) => cell(0, 1, h, BFlab, text.split('\n').map(l => P(l, 20, cp)).join(''));
      const val = (body, h, va) => cell(1, 6, h, BFv, body, va);

      row(2505, lab('프로젝트명', 2505), val(P(g.name, 27, Cv), 2505));
      row(2739, lab('인적사항', 2739), val(P(g.members, 26, Cv), 2739));
      row(2697, lab('활동 기간', 2697), val(P(g.period, 22, Cv), 2697));
      row(2697, lab('활동 장소', 2697), val(P(g.place, 22, Cv), 2697));
      row(12000, lab('활동 내용', 12000), val((g.lines.length ? g.lines : ['']).flatMap((l, i) => i ? [P('', 27, Cc), P(l, 27, Cc)] : [P(l, 27, Cc)]).join(''), 12000, 'TOP'));
      const ph = g.photos || [];
      let k = 0;
      // 쪽(본문 232mm)을 넘지 않게: 글 칸이 길면 사진 높이를 줄인다
      const valW0 = sub.reduce((a, b) => a + b, 0);
      const cl0 = (g.lines.length ? g.lines : ['']).flatMap((l, i) => i ? ['', l] : [l]);
      const fixedH = 2505 + 2739 + 2697 + 2697 + Math.max(12000, textH(cl0, valW0)) + Math.max(8000, textH(g.evals, valW0));
      const pr0 = window.photoRows(ph.length);
      const roomForPics = 232 * MM - 22 * MM - fixedH - pr0.length * (600 + 2519);
      const wantPics = pr0.reduce((a, n) => a + (n === 1 ? 60 : n === 2 ? 50 : 38) * MM, 0);
      const picScale = Math.max(0.45, Math.min(1, roomForPics / wantPics));
      window.photoRows(ph.length).forEach(n => {
        const cs = 6 / n, maxH = Math.round((n === 1 ? 60 : n === 2 ? 50 : 38) * MM * picScale);
        const items = [];
        let rowH = 0;
        for (let j = 0; j < n; j++) {
          const p = ph[k++];
          const cw = sub.slice(j * cs, j * cs + cs).reduce((a, b) => a + b, 0) - 1300;
          let pw = 0, pH = 0, ref = '';
          const m = p && String(p.src).match(/^data:image\/(jpe?g|png|gif|bmp);base64,(.+)$/i);
          if (m) {
            const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
            ref = 'image' + (images.length + 1);
            images.push({ name: `BinData/${ref}.${ext}`, ref, ext, b64: m[2] });
            pw = cw; pH = Math.round(cw * (p.h || 3) / (p.w || 4));
            if (pH > maxH) { pH = maxH; pw = Math.round(maxH * (p.w || 4) / (p.h || 3)); }
          }
          rowH = Math.max(rowH, (pH || Math.round(45 * MM * picScale)) + 600);
          items.push({ j, p, ref, pw, pH });
        }
        row(rowH, lab('활동 사진', rowH), ...items.map(({ j, ref, pw, pH }) => cell(1 + j * cs, cs, rowH, BFv,
          ref ? `<hp:p id="0" paraPrIDRef="25" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${Cv}">${picXml(ref, pw, pH)}<hp:t/></hp:run></hp:p>` : P('', 25, Cv))));
        row(2519, lab('사진 설명', 2519), ...items.map(({ j, p }) => cell(1 + j * cs, cs, 2519, BFv, P(p ? p.caption || '' : '', 23, Cc))));
      });
      row(8000, lab('한줄평가\n(잘된 점/\n아쉬운 점)', 8000, Clab9), val((g.evals.length ? g.evals : ['']).map(l => P(l, 11, Cc)).join(''), 8000, 'TOP'));
      const H = heights.reduce((a, b) => a + b, 0), TW = W.reduce((a, b) => a + b, 0);
      const valW = sub.reduce((a, b) => a + b, 0);
      const cl = (g.lines.length ? g.lines : ['']).flatMap((l, i) => i ? ['', l] : [l]);
      estH.push(H + Math.max(0, textH(cl, valW) - 12000) + Math.max(0, textH(g.evals, valW) - 8000));
      return `<hp:tbl id="${id()}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="0" rowCnt="${rows.length}" colCnt="7" cellSpacing="0" borderFillIDRef="6" noAdjust="0"><hp:sz width="${TW}" widthRelTo="ABSOLUTE" height="${H}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="283" right="283" top="283" bottom="283"/><hp:inMargin left="510" right="510" top="141" bottom="141"/>${rows.map(x => `<hp:tr>${x}</hp:tr>`).join('')}</hp:tbl>`;
    });
    if (!tables.length) tables.push('');
    // 쪽마다: 제목(표 밖, 가운데 굵게) → 빈 줄 → 표
    // 쪽 본문 높이(A4 297mm - 위 20 - 아래 15 - 머리말 15 - 꼬리말 15 = 232mm)에서 남는 만큼의 절반을 빈 줄로 위에 둔다
    const bodyH = 232 * MM, titleH = 13 * MM, lineH = 4.6 * MM;
    const spacer = i => {
      const n = Math.max(0, Math.floor(((bodyH - titleH - (estH[i] || 0)) / 2) * 0.85 / lineH));
      return Array.from({ length: n }, () => `<hp:p id="0" paraPrIDRef="20" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${Cc}"><hp:t/></hp:run></hp:p>`).join('');
    };
    const paras = tables.map((tb, i) =>
      `<hp:p id="0" paraPrIDRef="20" styleIDRef="0" pageBreak="${i ? 1 : 0}" columnBreak="0" merged="0"><hp:run charPrIDRef="${Cc}">${i ? '' : R.secpr}<hp:t/></hp:run></hp:p>`
      + spacer(i)
      + `<hp:p id="0" paraPrIDRef="20" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${Ctitle}"><hp:t>${x(titles[i] || '')}</hp:t></hp:run></hp:p>`
      + `<hp:p id="0" paraPrIDRef="20" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${Cv}"><hp:t/></hp:run></hp:p>`
      + `<hp:p id="0" paraPrIDRef="20" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${Cv}">${tb}<hp:t/></hp:run></hp:p>`);
    const section = R.secOpen + paras.join('') + '</hs:sec>';
    return pack(t, R.header, section, '학생주도 프로젝트 봉사활동 운영 보고서 - ' + ((d.pages[0] || {}).name || ''), images);
  };

  /* 「학생주도 프로젝트 봉사활동 보고서」(최종): 1쪽 계획·기록 요약 표, 다음 쪽부터 활동사진(한 줄에 두 장).
     d = finalReportData() 결과. 서식은 운영 보고서 양식(rep1)의 것을 쓴다. */
  window.finalReportHwpx = function (d) {
    const t = T(), R = t.rep1;
    uid = 3000;
    const images = [];
    const BFt = 7, BFlab = 8, BFv = 5;
    const Ctitle = R.titleChar || 17, Clab = 7, Csub = 19, Cv = 11, Cc = 18, Cphoto = 17;
    const P = (text, pp, cp) => `<hp:p id="0" paraPrIDRef="${pp}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${cp}">${text === '' ? '<hp:t/>' : `<hp:t>${x(text)}</hp:t>`}</hp:run></hp:p>`;
    const Ps = (lines, pp, cp) => (lines.length ? lines : ['']).map(l => P(l, pp, cp)).join('');
    // 표 만들기: rows = [{ h, cells: [{ c, cs, rs, bf, body, va }] }]
    const table = (W, rows) => {
      const TW = W.reduce((a, b) => a + b, 0);
      const trs = rows.map((row, r) => row.cells.map(cl => {
        const cs = cl.cs || 1, rs = cl.rs || 1;
        const w = W.slice(cl.c, cl.c + cs).reduce((a, b) => a + b, 0);
        const h = rows.slice(r, r + rs).reduce((a, b) => a + b.h, 0);
        return `<hp:tc name="" header="0" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="${cl.bf}"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="${cl.va || 'CENTER'}" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${cl.body}</hp:subList><hp:cellAddr colAddr="${cl.c}" rowAddr="${r}"/><hp:cellSpan colSpan="${cs}" rowSpan="${rs}"/><hp:cellSz width="${w}" height="${h}"/><hp:cellMargin left="510" right="510" top="141" bottom="141"/></hp:tc>`;
      }).join(''));
      const H = rows.reduce((a, b) => a + b.h, 0);
      return { H, xml: `<hp:tbl id="${id()}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="0" rowCnt="${rows.length}" colCnt="${W.length}" cellSpacing="0" borderFillIDRef="6" noAdjust="0"><hp:sz width="${TW}" widthRelTo="ABSOLUTE" height="${H}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="283" right="283" top="283" bottom="283"/><hp:inMargin left="510" right="510" top="141" bottom="141"/>${trs.map(x => `<hp:tr>${x}</hp:tr>`).join('')}</hp:tbl>` };
    };
    const lab = (c, text, o = {}) => ({ c, cs: o.cs, rs: o.rs, bf: BFlab, body: String(text).split('\n').map(l => P(l, 20, o.cp || Clab)).join('') });
    const val = (c, body, o = {}) => ({ c, cs: o.cs, bf: BFv, body, va: o.va });
    // 글 길이로 칸 높이 어림(9~10pt 한 줄 ≈ 4.6mm)
    const textH = (lines, widthHU) => {
      const per = Math.max(6, Math.floor((widthHU - 1020) / MM / 3.4));
      const n = (lines.length ? lines : ['']).reduce((a, l) => a + Math.max(1, Math.ceil(String(l).length / per)), 0);
      return Math.round(n * 4.6 * MM + 600);
    };

    // 1쪽
    const W1 = [6800, 5000, 14560, 6380, 5100, 4680], full = W1.slice(1).reduce((a, b) => a + b, 0);
    const rows1 = [];
    const goal = d.goal.map(l => '• ' + l);
    rows1.push({ h: 2400, cells: [lab(0, '활동주제'), val(1, P(d.topic, 23, Cv), { cs: 5 })] });
    rows1.push({ h: 2700, cells: [lab(0, '프로젝트명\n(봉사활동명)'), val(1, P(d.name, 23, Cv), { cs: 5 })] });
    rows1.push({ h: Math.max(3200, textH(goal, full)), cells: [lab(0, '활동목표'), val(1, Ps(goal, 27, Cv), { cs: 5 })] });
    rows1.push({ h: 2400, cells: [lab(0, '활동기간'), val(1, P(d.period, 23, Cv), { cs: 2 }), lab(3, '활동횟수'), val(4, P(`${d.count}회`, 23, Cv), { cs: 2 })] });
    rows1.push({ h: 2400, cells: [lab(0, '봉사장소'), val(1, P(d.places, 23, Cv), { cs: 5 })] });
    rows1.push({ h: 2400, cells: [lab(0, '봉사인원'), val(1, P(d.people, 23, Cv), { cs: 5 })] });
    const nR = d.rows.length;
    rows1.push({ h: 2900, cells: [lab(0, '세부\n활동내용', { rs: nR + 2 }),
      lab(1, '활동일정\n(월/일)', { cp: Csub }), lab(2, '활동 내용', { cp: Csub }), lab(3, '활동 장소', { cp: Csub }), lab(4, '활동인원\n(실인원)', { cp: Csub }), lab(5, '활동시간', { cp: Csub })] });
    d.rows.forEach(r => rows1.push({ h: Math.max(2300, textH([r.content], W1[2])), cells: [1, 2, 3, 4, 5].map((c, k) => val(c, P([r.date, r.content, r.place, r.people, r.hours][k], 23, Cc))) }));
    rows1.push({ h: 2300, cells: [val(1, P('합계', 20, Clab), { cs: 4 }), val(5, P(`${d.hours}시간`, 20, Clab))] });
    rows1.push({ h: Math.max(10000, textH(d.eval, full)), cells: [lab(0, '활동평가'), val(1, Ps(d.eval, 27, Cv), { cs: 5, va: 'TOP' })] });
    const t1 = table(W1, rows1);

    // 사진 쪽
    const W2 = [6800, 17860, 17860];
    const photoTables = (d.photoPages || []).map((rows, pi) => {
      const rr = [{ h: 2300, cells: [{ c: 0, cs: 3, bf: BFt, body: P(`활동사진${pi ? ` (${pi + 1})` : ''}`, 20, Cphoto) }] }];
      rows.forEach(row => {
        const maxH = Math.round(40 * MM);   // 한 쪽에 네 줄(8장)이 들어가게
        let rowH = Math.round(34 * MM);
        const cells = row.items.map((ph, j) => {
          if (!ph) return val(1 + j, P('', 25, Cv));
          const m = String(ph.src).match(/^data:image\/(jpe?g|png|gif|bmp);base64,(.+)$/i);
          if (!m) return val(1 + j, P('', 25, Cv));
          const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
          const ref = 'image' + (images.length + 1);
          images.push({ name: `BinData/${ref}.${ext}`, ref, ext, b64: m[2] });
          let pw = W2[1] - 1300, pH = Math.round(pw * (ph.h || 3) / (ph.w || 4));
          if (pH > maxH) { pH = maxH; pw = Math.round(maxH * (ph.w || 4) / (ph.h || 3)); }
          rowH = Math.max(rowH, pH + 600);
          return val(1 + j, `<hp:p id="0" paraPrIDRef="25" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${Cv}">${picXml(ref, pw, pH)}<hp:t/></hp:run></hp:p>`);
        });
        rr.push({ h: rowH, cells: [lab(0, row.label || ''), ...cells] });
        rr.push({ h: 2500, cells: [lab(0, '사진설명'), ...row.items.map((ph, j) => val(1 + j, P(ph ? ph.caption || '' : '', 23, Cc)))] });
      });
      return table(W2, rr);
    });

    // 쪽 가운데 맞춤: 본문 232mm에서 남는 높이의 절반만큼 빈 줄(약 4.6mm)
    const bodyH = 232 * MM, lineH = 4.6 * MM;
    const blank = br => `<hp:p id="0" paraPrIDRef="20" styleIDRef="0" pageBreak="${br ? 1 : 0}" columnBreak="0" merged="0"><hp:run charPrIDRef="${Cc}"><hp:t/></hp:run></hp:p>`;
    const spacer = h => Array.from({ length: Math.max(0, Math.floor((bodyH - h) / 2 / lineH)) }, () => blank(false)).join('');
    const tblPara = tb => `<hp:p id="0" paraPrIDRef="20" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${Cv}">${tb.xml}<hp:t/></hp:run></hp:p>`;
    let body = `<hp:p id="0" paraPrIDRef="20" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${Cc}">${R.secpr}<hp:t/></hp:run></hp:p>`
      + spacer(t1.H + 18 * MM)
      + `<hp:p id="0" paraPrIDRef="20" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${Ctitle}"><hp:t>${x(d.title)}</hp:t></hp:run></hp:p>`
      + blank(false) + tblPara(t1);
    photoTables.forEach(tb => { body += blank(true) + spacer(tb.H + 5 * MM) + tblPara(tb); });
    const section = R.secOpen + body + '</hs:sec>';
    return pack(t, R.header, section, d.title + ' - ' + (d.name || ''), images);
  };

  /* root: 인쇄용 HTML이 들어 있는 요소. title: 문서 제목 */
  /* opt.center: 쪽마다 위에 빈 줄을 넣어 위아래 가운데에 놓는다.
     높이는 브라우저에서 잰 .pg 높이로 어림한다(한글 본문 높이 277mm, 빈 줄 하나 ≈ 6.6mm). */
  window.HWPX_CENTER = { bodyMM: 277, lineMM: 6.6, k: 0.53, safe: 1.0 };   // k: 한글 높이 ÷ 브라우저 높이(실측)
  window.htmlToHwpx = function (root, title, opt = {}) {
    const t = T(); if (!t) throw new Error('한글 서식 파일을 불러오지 못했습니다.');
    uid = 1000;
    const ctx = { images: [] };
    const paras = [];
    const cfg = window.HWPX_CENTER;
    [...root.querySelectorAll(':scope > .pg')].forEach((pg, i) => {
      const out = page(pg, ctx, i === 0);
      if (opt.center && out.length) {
        const hMM = pg.getBoundingClientRect().height / (96 / 25.4) * cfg.k;
        const n = Math.max(0, Math.floor((cfg.bodyMM - hMM) / 2 * cfg.safe / cfg.lineMM));
        if (n) {
          const br = /^<hp:p [^>]*pageBreak="1"/.test(out[0]);
          if (br) out[0] = out[0].replace('pageBreak="1"', 'pageBreak="0"');
          const sp = Array.from({ length: n }, (_, j) => para('', P.body, C.body, { br: br && j === 0 }));
          out.unshift(...sp);
        }
      }
      paras.push(...out);
    });
    if (!paras.length) paras.push(para('', P.body, C.body));
    // 첫 문단에 쪽 설정(secPr)을 넣는다
    paras[0] = paras[0].replace(/(<hp:run charPrIDRef="\d+">)/, `$1${t.secpr}`);
    const section = t.secOpen + paras.join('') + '</hs:sec>';
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const hpf = t.hpfOpen + `<opf:metadata><opf:title>${x(title)}</opf:title><opf:language>ko</opf:language><opf:meta name="creator" content="text">프로젝트 봉사</opf:meta><opf:meta name="CreatedDate" content="text">${now}</opf:meta><opf:meta name="ModifiedDate" content="text">${now}</opf:meta></opf:metadata><opf:manifest><opf:item id="header" href="Contents/header.xml" media-type="application/xml"/>`
      + ctx.images.map(im => `<opf:item id="${im.ref}" href="${im.name}" media-type="image/${im.ext}" isEmbeded="1"/>`).join('')
      + `<opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/><opf:item id="settings" href="settings.xml" media-type="application/xml"/></opf:manifest><opf:spine><opf:itemref idref="header" linear="yes"/><opf:itemref idref="section0" linear="yes"/></opf:spine></opf:package>`;
    const enc = new TextEncoder(), s = v => enc.encode(v);
    const files = [
      { name: 'mimetype', bytes: s('application/hwp+zip') },
      { name: 'version.xml', bytes: s(t.version) },
      { name: 'Contents/header.xml', bytes: s(t.header) },
      ...ctx.images.map(im => ({ name: im.name, bytes: b64bytes(im.b64) })),
      { name: 'Contents/section0.xml', bytes: s(section) },
      { name: 'Preview/PrvText.txt', bytes: s(title) },
      { name: 'settings.xml', bytes: s(t.settings) },
      { name: 'META-INF/container.rdf', bytes: s(t.rdf) },
      { name: 'Contents/content.hpf', bytes: s(hpf) },
      { name: 'META-INF/container.xml', bytes: s(t.container) },
      { name: 'META-INF/manifest.xml', bytes: s(t.manifest) },
    ];
    return zip(files);
  };
})();
