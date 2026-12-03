(() => {
  const fields = {
    capital: ['Capital (USD)', 1e9], days: ['Holding (days)', 36500],
    gas: ['Gas (USD)', 1e9], bridge: ['Bridge fees (USD)', 1e9], trade: ['Transaction fees (USD)', 1e9],
    minutes: ['Hands-on time (min)', 1e7], rate: ['Annual opportunity rate (%)', 100],
    reward: ['Hypothetical reward (USD)', 1e9], loss: ['Principal loss (%)', 100],
  };
  const labels = { documented_path: 'Documented path', conditional_review: 'Conditional review', research_required: 'Research required' };
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const scenarios = [['Conservative', 1.25, .5, 1.5], ['Base', 1, 1, 1], ['Optimistic', .75, 1.5, .5]];
  const saved = new Map();

  function calculate(input) {
    const costs = input.gas + input.bridge + input.trade;
    const opportunity = input.capital * input.rate / 100 * input.days / 365;
    const lost = input.capital * input.loss / 100;
    const breakEven = costs + opportunity + lost;
    const net = input.reward - breakEven;
    return { costs, opportunity, lost, breakEven, net, noAirdrop: breakEven ? -breakEven : 0,
      hourly: input.minutes ? net * 60 / input.minutes : null,
      onCapital: input.capital ? net / input.capital * 100 : null };
  }

  function parse(values) {
    const valid = {};
    const missing = [];
    for (const [key, [label, max]] of Object.entries(fields)) {
      const raw = String(values[key] ?? '').trim();
      const value = Number(raw);
      if (!raw || !Number.isFinite(value) || value < 0 || value > max) missing.push(label);
      else valid[key] = value;
    }
    return { valid, missing };
  }

  function assess(readiness, result) {
    if (readiness === 'research_required') return 'Research required';
    if (!result || readiness !== 'documented_path') return 'Insufficient evidence';
    if (Math.abs(result.net) < .005) return 'At break-even';
    return result.net > 0 ? 'Positive scenario' : 'Below break-even';
  }

  function variants(input) {
    return scenarios.map(([label, fee, reward, loss]) => [label, calculate({ ...input,
      gas: input.gas * fee, bridge: input.bridge * fee, trade: input.trade * fee,
      reward: input.reward * reward, loss: Math.min(100, input.loss * loss),
    })]);
  }

  function sensitivity(input) {
    return [
      ['Capital', (factor) => ({ capital: input.capital * factor })],
      ['Direct fees', (factor) => ({ gas: input.gas * factor, bridge: input.bridge * factor, trade: input.trade * factor })],
      ['Reward', (factor) => ({ reward: input.reward * factor })],
    ].map(([label, patch]) => [label, ...[.75, 1, 1.25].map((factor) => calculate({ ...input, ...patch(factor) }).net)]);
  }

  function render(row) {
    const plan = row.farm_plan;
    const content = node('div');
    const quote = plan.gas.min === null ? 'Unknown' : `${plan.gas.min}–${plan.gas.max} ${plan.gas.unit}`;
    content.append(node('p', `${labels[plan.readiness]} · Gas evidence: ${quote}. ${plan.gas.basis}`, 'note'),
      node('p', 'Enter USD assumptions for entry and exit. Use 0 only for costs that do not apply. This simulation gives no forecast or odds.', 'note'));
    const form = node('div', undefined, 'sim-inputs');
    const output = node('div'); output.id = 'sim-output';
    output.setAttribute('aria-live', 'polite');
    const inputs = Object.entries(fields).map(([key, [label, max]]) => {
      const wrapper = node('label', label);
      const input = node('input'); input.type = 'number'; input.min = '0'; input.max = max;
      input.step = 'any'; input.placeholder = 'Unknown'; input.id = `sim-${key}`;
      input.addEventListener('input', update); wrapper.append(input); form.append(wrapper);
      return [key, input];
    });
    function update() {
      const values = Object.fromEntries(inputs.map(([key, input]) => [key, input.value]));
      saved.set(row.slug, values);
      const { valid, missing } = parse(values);
      if (missing.length) {
        output.replaceChildren(node('strong', assess(plan.readiness)), node('p', `Enter valid values: ${missing.join(', ')}.`, 'note'));
        return;
      }
      const r = calculate(valid);
      const measures = [['Direct fees', r.costs], ['Opportunity cost', r.opportunity], ['Capital loss', r.lost],
        ['Total economic cost / break-even reward', r.breakEven], ['Net result', r.net], ['No airdrop', r.noAirdrop],
        ['Net per hands-on hour', r.hourly], ['Net / capital', r.onCapital]];
      const summary = measures.map(([name, value], i) => [name, value === null ? 'N/A' : i === 7 ? `${value.toFixed(2)}%` : usd.format(value)]);
      const chart = node('div');
      const scale = Math.max(r.breakEven, valid.reward);
      for (const [name, value] of [...measures.slice(0, 4), ['Hypothetical reward', valid.reward]]) {
        chart.append(barRow(name, value, scale, usd.format(value)));
      }
      output.replaceChildren(node('h4', assess(plan.readiness, r)), dataTable(['Measure', 'Result'], summary),
        node('h4', 'Costs and break-even'), chart,
        node('h4', 'Three scenarios'), dataTable(['Scenario', 'Net', 'Break-even'], variants(valid).map(([name, x]) => [name, usd.format(x.net), usd.format(x.breakEven)])),
        node('h4', 'Sensitivity · net USD'), dataTable(['Vary one input', '−25%', 'Base', '+25%'], sensitivity(valid).map(([name, ...v]) => [name, ...v.map((n) => usd.format(n))])));
    }
    function fill(values) {
      for (const [key, input] of inputs) input.value = values[key] ?? '';
      update();
    }
    const help = node('details');
    help.append(node('summary', 'Formulas and scenario rules'),
      node('p', 'Direct fees = gas + bridge + trade. Opportunity cost = capital × annual rate / 100 × days / 365 (simple). Loss = capital × loss rate / 100. Break-even = direct fees + opportunity cost + loss. Net = reward − break-even. No airdrop = −break-even. Net/hour = net × 60 / minutes. Net/capital = 100 × net / capital.'),
      node('p', 'Conservative: fees ×1.25, reward ×0.5, loss rate ×1.5. Optimistic: fees ×0.75, reward ×1.5, loss rate ×0.5. Loss capped at 100%. Base uses your inputs. Sensitivity varies one input at a time.'));
    const actions = node('div', undefined, 'actions');
    const capital = node('select');
    capital.setAttribute('aria-label', 'Farm Plan capital scenario');
    const choices = plan.capital_scenarios ?? [];
    for (const [label, value] of [['No capital import', ''], ...choices.map((x, i) => [`${x.label} · ${x.amount} ${x.unit}`, String(i)])]) {
      const option = node('option', label); option.value = value; capital.append(option);
    }
    if (choices.length) actions.append(capital);
    actions.append(button('Use Farm Plan', () => {
      const values = Object.fromEntries(inputs.map(([key, input]) => [key, input.value]));
      const choice = capital.value ? choices[Number(capital.value)] : null;
      if (choice && ['USD', 'USD equivalent'].includes(choice.unit)) values.capital = choice.amount;
      values.minutes = plan.hands_on_minutes;
      fill(values);
    }), button('Load illustration', () => fill({ capital: 100, days: 30, gas: 1, bridge: 1, trade: 1, minutes: 45, rate: 5, reward: 10, loss: 2 })),
    button('Reset Scenario', () => { capital.value = ''; fill({}); }));
    content.append(form, actions, node('small', 'Farm Plan imports estimated planning minutes and optional hypothetical USD capital. Enter fees, duration and rewards separately. The illustration uses example inputs.'), help, output);
    fill(saved.get(row.slug) ?? {});
    const panel = card(`Farm Simulator · ${row.name}`, content, true); panel.id = 'farm-simulator';
    return panel;
  }

  window.FarmSimulator = { calculate, parse, assess, variants, sensitivity, render };
})();
