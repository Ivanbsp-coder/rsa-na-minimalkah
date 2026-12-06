(() => {
  "use strict";

  function guideTable(input, modulus, e, degree, active) {
    const powers = [...new Set([1, 2, e, degree])].sort((a, b) => a - b);
    const heads = powers.map(k => `<th scope="col"${active && k === degree ? ' class="power-focus"' : ""}>${k}</th>`);
    const cells = powers.map(k => {
      if (k === degree && !active) {
        return '<td aria-label="Узнаем при выполнении хода">?</td>';
      }
      const value = RSA.powMod(input, k, modulus);
      return `<td${k === degree ? ' class="power-focus"' : ""}>${value}</td>`;
    });
    return `<table class="power-table" aria-label="Степени числа ${input} по модулю ${modulus}">
      <thead><tr><th scope="col">Степень</th>${heads.join("")}</tr></thead>
      <tbody><tr><th scope="row">Остаток</th>${cells.join("")}</tr></tbody>
    </table>`;
  }

  function laboratoryTable(mapping, input, active, degree, modulus) {
    const counts = Array(modulus).fill(0);
    for (const image of mapping) counts[image]++;
    const headers = mapping.map((_, coordinate) =>
      `<th scope="col"${coordinate === input ? ' class="power-focus"' : ""}>${coordinate}</th>`);
    const cells = mapping.map((image, coordinate) => {
      const duplicate = counts[image] > 1;
      const classes = [];
      if (coordinate === input && active) classes.push("power-focus");
      if (duplicate) classes.push("power-duplicate");
      const mark = duplicate ? '<sup aria-hidden="true">×</sup>' : "";
      return `<td class="${classes.join(" ")}">${image}${mark}</td>`;
    });
    return `<table class="power-table" aria-label="Переходы всех остатков по модулю ${modulus}, степень ${degree}">
      <thead><tr><th scope="col">Было</th>${headers.join("")}</tr></thead>
      <tbody><tr><th scope="row">Стало</th>${cells.join("")}</tr></tbody>
    </table>`;
  }

  function mappingNote(mapping, coordinateName) {
    const firstIndex = new Map();
    for (const [index, image] of mapping.entries()) {
      if (firstIndex.has(image)) {
        const first = firstIndex.get(image);
        return `× отмечает совпадения. Например, ${coordinateName} ${first} и ${index} переходят в ${image}.`;
      }
      firstIndex.set(image, index);
    }
    return "В нижней строке каждая координата встречается ровно один раз.";
  }

  function panel({ number, title, plural, input, modulus, degree, e, mapping, active, lab }) {
    const value = RSA.powMod(input, degree, modulus);
    let note = `Исходная координата ${input}. Берём остатки по модулю ${modulus}.`;
    if (lab || active) {
      note = `${input}<sup>${degree}</sup> mod ${modulus} = ${value}`;
    }
    const table = lab
      ? laboratoryTable(mapping, input, active, degree, modulus)
      : guideTable(input, modulus, e, degree, active);
    const footer = lab ? `<p class="power-note power-foot">${mappingNote(mapping, plural)}</p>` : "";
    return `<h3 class="table-title"><span class="table-number">Таблица ${number}.</span> ${title}</h3><p class="power-note">${note}</p><div class="power-scroll">${table}</div>${footer}`;
  }

  function verdict(e, analysis, periodFormula) {
    const { n, L, d, factor, valid } = analysis;
    if (n === 6) {
      const outcome = valid
        ? `При e = ${e} каждая из шести клеток переходит в себя. Шифртекст можно прочитать как исходное сообщение.`
        : `При e = ${e} сообщения 1 и 5 дают 1, а 2 и 4 дают 4. Получаются четыре разных результата. Для 1 и 4 обратный ход неоднозначен.`;
      const summary = `<h3 class="verdict-title">Почему на доске 2 × 3 нельзя скрыть сообщение?</h3>
        <p>Остатки 0 и 1 сохраняются при любой положительной степени. По модулю 2 это все остатки. По модулю 3 есть ещё 2, то есть −1. Нечётная степень сохраняет −1, а чётная переводит его в 1.</p>
        <p><strong>${outcome}</strong></p>
        <p>Единственная обратимая перестановка, которую здесь даёт возведение в степень, оставляет все числа на месте.</p>`;
      return { summary, notes: "" };
    }
    const gcd = RSA.gcd(e, L);
    const reason = valid
      ? "Обе таблицы переставляют координаты. У каждой клетки есть единственный обратный ход."
      : "Разные клетки дают один и тот же шифртекст. Вернуть каждое сообщение одной обратной степенью невозможно.";
    const title = valid ? "Степень даёт обратимый ход. Шифрование возможно" : "Координаты сливаются. Шифрование невозможно";
    const summary = `<h3 class="verdict-title">${title}</h3>
      <p>${reason}</p>
      <p>Общий период ${periodFormula}. Для обратимости нужен НОД(e, L) = 1. Здесь НОД(${e}, ${L}) = ${gcd}.</p>`;
    const parts = [];
    if (valid) {
      parts.push(`<p>Обратная степень <strong>d = ${d}</strong>. Произведение ${e} × ${d} даёт остаток 1 при делении на ${L}.</p>`);
    }
    if (factor > 1) {
      parts.push(`<p><strong>Виден множитель.</strong> Открытые числа e = ${e} и n = ${n} имеют общий делитель ${factor}. Деление ${n} ÷ ${factor} = ${n / factor} даёт второй множитель.</p>`);
    }
    if (valid && e % L === 1) {
      parts.push("<p><strong>Все клетки остаются на месте.</strong> При такой степени любой шифртекст совпадает с исходным числом.</p>");
    } else if (valid && e * e % L === 1) {
      parts.push(`<p><strong>Открытая степень возвращает все сообщения.</strong> Число ${e}<sup>2</sup> даёт остаток 1 при делении на ${L}. Достаточно применить e второй раз.</p>`);
    }
    return { summary, notes: parts.join("") };
  }

  globalThis.renderPowers = function renderPowers({ p, q, e, m, analysis, periodFormula, mode, phase, back }) {
    const lab = mode === "lab";
    const decrypt = Boolean(back && analysis.valid);
    const degree = decrypt ? analysis.d : e;
    const start = decrypt ? RSA.powMod(m, e, analysis.n) : m;
    const axes = [
      { id: "power-row", number: 2, title: "Переход строки", plural: "строки", modulus: p, mapping: analysis.rows, active: phase >= 1 },
      { id: "power-col", number: 3, title: "Переход столбца", plural: "столбцы", modulus: q, mapping: analysis.cols, active: phase >= 2 }
    ];
    for (const axis of axes) {
      const mapping = decrypt ? axis.mapping.map((_, x) => RSA.powMod(x, degree, axis.modulus)) : axis.mapping;
      document.getElementById(axis.id).innerHTML = panel({
        ...axis, input: start % axis.modulus, degree, e, mapping, lab
      });
    }
    const detail = document.getElementById("degree-verdict");
    detail.dataset.valid = String(analysis.valid);
    detail.classList.toggle("degenerate", analysis.n === 6);
    detail.hidden = !lab;
    if (lab) {
      const { summary, notes } = verdict(e, analysis, periodFormula);
      const intro = document.getElementById("degree-summary");
      const extra = document.getElementById("degree-notes");
      if (intro.innerHTML !== summary) intro.innerHTML = summary;
      if (extra.innerHTML !== notes) extra.innerHTML = notes;
      document.getElementById("gcd-explanation").hidden = analysis.n === 6;
    }
  };
})();
