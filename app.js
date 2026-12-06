(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const state = {
    p: 5, q: 11, e: 3, m: 2, mode: 'guide', stage: 'ready',
    phase: 0, back: false, other: null, showCycles: false, publicTrail: []
  };
  let analysis, cells;
  let timers = [];

  function resetMove() {
    timers.forEach(clearTimeout);
    timers = [];
    Object.assign(state, {stage:'ready', phase:0, back:false, other:null, publicTrail:[]});
    byId('inverse').open = false;
  }

  function calculateBoard() {
    analysis = RSA.analyze(state.p, state.q, state.e);
    cells = RSA.board(state.p, state.q);
  }

  function setOptions(id, values, selected) {
    byId(id).replaceChildren(...values.map(x => new Option(String(x), String(x), false, x === selected)));
  }

  function updateControls() {
    const {p, q, e, m} = state;
    setOptions('p', RSA.primes, p);
    setOptions('q', RSA.primes, q);
    const {n, L} = analysis;
    const reversible = [];
    const merging = [];
    for (let degree = 2; degree < n; degree++) {
      if (RSA.gcd(degree, L) === 1) reversible.push(degree);
      else merging.push(degree);
    }
    setOptions('reversible-degrees', reversible, e);
    setOptions('merging-degrees', merging, e);
    byId('e').value = String(e);
    setOptions('message', Array.from({length:n}, (_,i) => i), m);
    byId('choice-hint').textContent = 'На доске '+p+' × '+q+' можно выбрать любое сообщение от 0 до '+(n-1)+
      '. Для обратимого хода e должно быть взаимно просто с НОК('+p+' − 1, '+q+' − 1) = '+L+'.';
    byId('suggestions').hidden = n !== 55;
    byId('six-preset').hidden = n === 6;
    byId('six-degrees').hidden = n !== 6;
  }

  function changeControl(id) {
    const value = Number(byId(id).value);
    resetMove();
    if (id === 'p' || id === 'q') {
      const otherPrime = id === 'p' ? 'q' : 'p';
      if (value === state[otherPrime]) state[otherPrime] = state[id];
      state[id] = value;
      state.e = Math.min(state.e, state.p*state.q-1);
      state.m %= state.p*state.q;
    } else if (id === 'e') {
      state.e = value;
    } else {
      state.m = value;
    }
    calculateBoard();
    updateControls();
    render();
  }

  function move() {
    const {p, q, e, m, back, publicTrail} = state;
    const walking = publicTrail.length >= 2;
    let from = m;
    if (back) from = RSA.powMod(m, e, analysis.n);
    if (walking) from = publicTrail.at(-2);
    const degree = back ? analysis.d : e;
    const to = walking ? publicTrail.at(-1) : RSA.powMod(from, degree, analysis.n);
    const closed = walking && to === publicTrail[0];
    return {from, to, degree, walking, closed, row:from%p, col:from%q, nextRow:to%p, nextCol:to%q};
  }

  function renderBoard(path) {
    const {p, q, mode, m, e, other, phase, showCycles} = state;
    const lab = mode === 'lab';
    const board = byId('board');
    const cycleName = {fixed:'неподвижная клетка', pair:'цикл из двух клеток', long:'цикл длиннее двух'};
    const cycleCounts = {fixed:0, pair:0, long:0};
    const colorCycles = lab && analysis.valid && showCycles;
    const earlierCells = new Set(state.publicTrail.slice(0, -2));
    earlierCells.delete(path.to);
    const colHeads = Array.from({length:q}, (_,b) =>
      '<th scope="col" class="'+(phase >= 2 && b === path.nextCol ? 'axis' : '')+'">'+b+'</th>');
    const rows = cells.map((line,a) => {
      const rowActive = phase >= 1 && a === path.nextRow;
      const rowHead = '<th scope="row" class="'+(rowActive ? 'axis' : '')+'">'+a+'</th>';
      const data = line.map((x,b) => {
        const classes = [];
        let description = 'Сообщение '+x+', строка '+a+', столбец '+b;
        let label = String(x);
        if (analysis.n === 6) {
          const output = RSA.powMod(x, e, analysis.n);
          label = x+' → '+(output === x ? output : '<strong class="changed-output">'+output+'</strong>');
          description += ', результат '+output;
        }
        if (colorCycles) {
          const kind = RSA.classify(x, e, analysis.n);
          classes.push('cycle-'+kind);
          cycleCounts[kind]++;
          description += ', '+cycleName[kind];
        }
        if (rowActive || (phase >= 2 && b === path.nextCol)) classes.push('axis');
        if (earlierCells.has(x)) {
          classes.push('visited');
          description += ', пройденная клетка';
        }
        if (x === path.from) {
          classes.push('start');
          if (path.closed) {
            classes.push('recovered');
            description += ', подтверждённое исходное сообщение';
          }
        }
        if (x === other) classes.push('witness');
        if (phase === 3 && x === path.to) {
          classes.push('finish');
          if (path.walking) description += ', результат хода';
          if (x === path.from || x === other) classes.push('both');
        }
        const content = lab
          ? '<button type="button" aria-label="'+description+'" tabindex="'+(x === m ? 0 : -1)+'">'+label+'</button>'
          : x;
        const cellLabel = !lab && path.walking ? ' aria-label="'+description+'"' : '';
        return '<td data-value="'+x+'" class="'+classes.join(' ')+'"'+cellLabel+'>'+content+'</td>';
      });
      return '<tr>'+rowHead+data.join('')+'</tr>';
    });
    board.innerHTML = '<thead><tr><th scope="col" aria-label="Строка и столбец">↓→</th>'+colHeads.join('')+
      '</tr></thead><tbody>'+rows.join('')+'</tbody>';
    board.style.setProperty('--cols', q+1);
    board.setAttribute('aria-label','Доска остатков '+p+' на '+q);
    let origin = state.back ? 'Шифртекст ' : 'Сообщение ';
    if (path.walking) origin = path.closed ? 'Исходное сообщение ' : 'Начало хода ';
    const legend = ['<span class="'+(path.closed ? 'recovered' : 'origin')+'">'+origin+path.from+'</span>'];
    if (other !== null) legend.push('<span class="other">Второе сообщение '+other+'</span>');
    if (phase === 3) legend.push('<span class="target">'+(state.back ? 'Вернулось ' : 'Результат ')+path.to+'</span>');
    if (earlierCells.size) legend.push('<span class="visited">Пройденные клетки</span>');
    byId('legend').innerHTML = legend.join('');
    byId('cycles-panel').hidden = !lab || !analysis.valid;
    byId('cycles').checked = showCycles;
    byId('cycles-info').hidden = !colorCycles;
    if (colorCycles) {
      byId('fixed-count').textContent = cycleCounts.fixed;
      byId('pair-count').textContent = cycleCounts.pair;
      byId('long-count').textContent = cycleCounts.long;
    }
  }

  function statusText(path) {
    const {m, e, p, q, phase, stage, back, other} = state;
    if (path.closed) {
      return 'Цикл замкнулся. Последняя стрелка '+path.from+' → '+path.to+' подтверждает исходное сообщение — '+path.from+'.';
    }
    if (path.walking) {
      return 'Шаг '+(state.publicTrail.length-1)+'. Открытая степень '+e+' переводит '+path.from+' в '+path.to+'.';
    }
    if (stage === 'ready') {
      if (!analysis.valid) return 'Посмотрите, какие два сообщения попадают в одну клетку при e = '+e+'.';
      return 'У числа '+m+' адрес ('+path.row+', '+path.col+'). '+
        (e === 3 ? 'Возведём обе координаты в куб.' : 'Возведём обе координаты в степень '+e+'.');
    }
    if (stage === 'moving') {
      return phase === 1
        ? 'Ищем строку. При делении на '+p+' получаем остаток '+path.nextRow+'.'
        : 'Ищем столбец. При делении на '+q+' получаем остаток '+path.nextCol+'.';
    }
    if (other !== null) return 'Оба сообщения дают '+path.to+'. По этому результату исходную клетку определить нельзя.';
    if (back) return 'Вернулись в клетку ('+path.nextRow+', '+path.nextCol+'). В ней исходное число '+m+'.';
    if (path.to === m) return 'Адрес сохранился. У этой клетки шифртекст совпадает с сообщением.';
    return 'В клетке ('+path.nextRow+', '+path.nextCol+') стоит '+path.to+'. Это шифртекст.';
  }

  function render() {
    const {p, q, e, mode, stage, back, other} = state;
    const periodFormula = `L = НОК(p − 1, q − 1) = НОК(${p} − 1, ${q} − 1) = НОК(${p-1}, ${q-1}) = ${analysis.L}`;
    const path = move();
    const lab = mode === 'lab';
    const busy = stage === 'moving';
    const done = state.phase === 3;
    byId('heading').textContent = lab ? 'Машинерия остатков' : 'Куда переедет двойка?';
    byId('lead').textContent = lab
      ? 'Меняйте простые числа и степень. Выберите сообщение в списке или нажмите на его клетку, чтобы проследить ход.'
      : 'Открытая степень шифрует число, секретная возвращает его обратно. Проследите за двойкой на доске остатков.';
    byId('open-lab').hidden = lab;
    byId('lab-controls').hidden = !lab;
    byId('coprime-count').hidden = !lab;
    byId('coprime-count').textContent = 'Сейчас на доске '+analysis.n+' клеток. Среди них φ('+analysis.n+') = '+analysis.phi+
      ' чисел взаимно просты с '+analysis.n+'. При обратимой степени расшифровываются все '+analysis.n+'.';
    byId('params').textContent = 'n = '+p+' × '+q+' = '+analysis.n;
    byId('board-note').textContent = 'В каждой клетке одно число от 0 до '+(analysis.n-1)+'. Строка — остаток при делении на '+p+', столбец — при делении на '+q+'.';
    if (analysis.n === 6) {
      byId('board-note').textContent = 'В каждой клетке слева сообщение, справа — результат возведения в степень '+e+' по модулю 6.';
    }
    renderBoard(path);
    renderPowers({...state, analysis, periodFormula, start:path.from, degree:path.degree});
    let route = 'Открытая степень e = '+e;
    if (state.phase === 1) route = 'Строка '+path.row+' → '+path.nextRow;
    if (state.phase === 2) route = 'Столбец '+path.col+' → '+path.nextCol;
    if (done) route = (other === null ? path.from : path.from+' и '+other)+' → '+path.to;
    if (path.walking) route = state.publicTrail.join(' → ');
    byId('route').textContent = route;
    byId('status').textContent = statusText(path);
    let action = analysis.valid ? 'Зашифровать' : 'Показать слияние';
    if (busy) action = 'Следим за ходом…';
    if (stage === 'encrypted') action = path.walking ? 'Расшифровать '+state.publicTrail[0] : 'Расшифровать';
    if (stage === 'returned') action = lab ? 'Зашифровать ещё раз' : 'Открыть машинерию остатков';
    if (stage === 'merged') action = 'Повторить слияние';
    byId('action').textContent = action;
    byId('action').disabled = busy;
    byId('replay').hidden = stage !== 'encrypted';
    byId('try-public').hidden = stage !== 'encrypted';
    byId('try-public').disabled = path.closed;
    byId('inverse').hidden = !analysis.valid || !done;
    if (!byId('inverse').hidden) {
      const {d, L} = analysis;
      byId('why').textContent = 'Почему обратная степень d = '+d+'?';
      byId('why-text').innerHTML = `
        <p>Строки доски заданы простым числом p = ${p}, столбцы — числом q = ${q}.
        По малой теореме Ферма к положительному показателю степени можно прибавить p − 1 = ${p-1}, и остаток по модулю ${p} сохранится.
        Для столбцов такой шаг равен q − 1 = ${q-1}.</p>
        <p>Для обеих координат берём наименьшее общее кратное этих шагов. <strong>${periodFormula}.</strong></p>
        <p>При шифровании и расшифровке показатели перемножаются.
        Здесь e × d = ${e} × ${d} = ${e*d} = 1 + ${(e*d-1)/L} × ${L}.
        Показатель отличается от 1 на целое число общих периодов, поэтому обе координаты возвращаются к исходным значениям.</p>`;
    }
  }

  // Choose a concrete collision on this board, using the selected message when it has a partner.
  function collision() {
    const images = new Map();
    for (let x = 0; x < analysis.n; x++) {
      const c = RSA.powMod(x, state.e, analysis.n);
      if (!images.has(c)) images.set(c, []);
      images.get(c).push(x);
    }
    const candidates = images.get(RSA.powMod(state.m, state.e, analysis.n));
    if (candidates.length > 1) return [state.m, candidates.find(x => x !== state.m)];
    return [...images.values()].find(group => group.length > 1).slice(0,2);
  }

  function run(back) {
    resetMove();
    if (!analysis.valid) {
      [state.m, state.other] = collision();
      byId('message').value = state.m;
    }
    state.back = back;
    state.stage = 'moving';
    state.phase = 1;
    const finish = () => {
      timers = [];
      state.phase = 3;
      state.stage = analysis.valid ? (back ? 'returned' : 'encrypted') : 'merged';
      if (state.stage === 'encrypted') state.publicTrail = [RSA.powMod(state.m, state.e, analysis.n)];
      render();
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }
    render();
    timers.push(setTimeout(() => { state.phase = 2; render(); }, 750));
    timers.push(setTimeout(finish, 1500));
  }

  function openLab() {
    resetMove();
    state.mode = 'lab';
    updateControls();
    render();
    byId('p').focus();
  }

  byId('open-lab').addEventListener('click', openLab);
  byId('action').addEventListener('click', () => {
    if (state.stage === 'moving') return;
    if (state.stage === 'returned' && state.mode === 'guide') {
      openLab();
      return;
    }
    run(state.stage === 'encrypted');
  });
  byId('six-preset').addEventListener('click', () => {
    resetMove();
    Object.assign(state, {p:2, q:3, e:5, m:2, showCycles:false});
    calculateBoard();
    updateControls();
    render();
    byId('e').focus();
  });
  byId('lab-controls').addEventListener('click', event => {
    const button = event.target.closest('button[data-degree]');
    if (button) {
      byId('e').value = button.dataset.degree;
      changeControl('e');
    }
  });
  byId('replay').addEventListener('click', () => run(false));
  byId('try-public').addEventListener('click', () => {
    if (state.stage !== 'encrypted' || move().closed) return;
    const current = state.publicTrail.at(-1);
    state.publicTrail.push(RSA.powMod(current, state.e, analysis.n));
    render();
  });
  byId('cycles').addEventListener('change', event => { state.showCycles = event.target.checked; render(); });
  for (const id of ['p','q','e','message']) byId(id).addEventListener('change', () => changeControl(id));

  function selectCell(value) {
    resetMove();
    state.m = value;
    byId('message').value = value;
    render();
    byId('board').querySelector('[data-value="'+value+'"] button').focus({preventScroll:true});
  }
  byId('board').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) selectCell(Number(button.parentElement.dataset.value));
  });
  byId('board').addEventListener('keydown', event => {
    const shift = {ArrowRight:[0,1], ArrowLeft:[0,-1], ArrowUp:[-1,0], ArrowDown:[1,0]}[event.key];
    if (!shift || state.mode !== 'lab') return;
    event.preventDefault();
    const row = (state.m % state.p + shift[0] + state.p) % state.p;
    const col = (state.m % state.q + shift[1] + state.q) % state.q;
    selectCell(cells[row][col]);
  });
  calculateBoard();
  render();
})();
