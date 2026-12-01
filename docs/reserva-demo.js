const form = document.querySelector('#simulador');
const panel = document.querySelector('#paso');
const stage = document.querySelector('#etapa');
const back = document.querySelector('#volver');
const next = document.querySelector('#avanzar');
const totalOutput = document.querySelector('#total');
const confirmation = document.querySelector('#confirmacion');
const rates = JSON.parse(document.querySelector('#tarifas').textContent);
const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const dateFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'UTC' });
const dayInMilliseconds = 86_400_000;
const skillLevels = ['Principiante', 'Avanzado', 'Experto'];
const equipment = {
    esqui: {
        label: 'Esquí',
        modes: {
            completo: { label: 'Equipo completo', rates: ['1-1', '1-2', '1-3'] },
            suelto: { label: 'Solo esquís', rates: ['1-4', '1-5', '1-6'] },
            botas: { label: 'Solo botas', variants: { 'Gama media': '1-7', 'Gama superior': '1-8' } },
            pack: { label: 'Pack supercompleto', rates: ['1-15', '1-16'] },
        },
    },
    snowboard: {
        label: 'Snowboard',
        modes: {
            completo: { label: 'Equipo completo', rates: ['1-9', '1-10'] },
            suelto: { label: 'Solo tabla', rates: ['1-11', '1-12'] },
            botas: { label: 'Solo botas', variants: { '1 BOA': '1-13', '2 BOA': '1-14' } },
            pack: { label: 'Pack supercompleto', rates: ['1-15', '1-16'] },
        },
    },
    junior: {
        label: 'Infantil',
        modes: {
            completo: { label: 'Equipo completo', rate: '2-1' },
            suelto: { label: 'Solo esquís o tabla', rate: '2-2' },
            botas: { label: 'Solo botas', rate: '2-3' },
            pack: { label: 'Pack supercompleto', rate: '2-4' },
        },
    },
    ropa: { label: 'Solo ropa y accesorios' },
};
const extrasByAge = {
    adult: ['1-17', '1-18', '1-19'],
    junior: ['2-5', '2-6', '2-7'],
};
const commonExtras = ['3-1', '3-2', '3-3', '3-4'];
const startingType = location.hash.slice(1);
const state = {
    step: 'dates', first: '', last: '', days: 0, count: 1, index: 0, people: [],
};

const newPerson = () => ({ type: '', mode: '', variant: '', age: '', level: '', sport: '', foot: '', height: '', extras: [] });
const charge = (id) => {
    const values = rates[id].rates;
    return values[Math.min(state.days, 3) - 1] + Math.max(0, state.days - 3) * values[3];
};
const chosenMode = (person) => equipment[person.type]?.modes?.[person.mode];
const selectedRate = (person) => {
    const mode = chosenMode(person);
    return mode?.rate ?? mode?.variants?.[person.variant] ?? mode?.rates?.[skillLevels.indexOf(person.level)];
};
const equipmentPrice = (person) => {
    const id = selectedRate(person);
    return id ? charge(id) : 0;
};
const extrasPrice = (person) => person.extras.reduce((sum, extra) => sum + charge(extra.id), 0);
const formatDate = (date) => dateFormat.format(new Date(date + 'T00:00:00Z'));

function choices(name, options, selected, required = true) {
    return options.map(({ value, label, detail = '' }) => `
        <label class="choice">
            <input type="radio" name="${name}" value="${value}" ${value === selected ? 'checked' : ''} ${required ? 'required' : ''}>
            <span>${label}${detail ? `<small>${detail}</small>` : ''}</span>
        </label>`).join('');
}

function choiceGroup(label, name, options, value) {
    return `<fieldset class="wizard-group">
        <legend>${label}</legend>
        <div class="choices">${choices(name, options, value)}</div>
    </fieldset>`;
}

function equipmentDetails(person) {
    if (!person.type) return '';
    if (person.type === 'ropa') {
        return choiceGroup('¿Para quién?', 'age', [
            { value: 'adult', label: 'Adulto' }, { value: 'junior', label: 'Infantil y junior' },
        ], person.age);
    }
    const modes = Object.entries(equipment[person.type].modes).map(([value, mode]) => ({
        value,
        label: mode.label,
        detail: mode.rate ? euros.format(charge(mode.rate)) : '',
    }));
    return choiceGroup('Material', 'mode', modes, person.mode) + `<div id="modalidad-detalles">${modeDetails(person)}</div>`;
}

function modeDetails(person) {
    const mode = chosenMode(person);
    if (!mode) return '';
    const junior = person.type === 'junior';
    const levels = mode.rates ? skillLevels.slice(0, mode.rates.length) : skillLevels;
    const variants = mode.variants ? Object.entries(mode.variants).map(([value, id]) => ({
        value, label: value, detail: euros.format(charge(id)),
    })) : [];
    const includes = person.mode === 'pack'
        ? 'Incluye equipo, chaqueta, pantalón, guantes, gafas y casco.'
        : person.mode === 'completo'
            ? junior ? 'Incluye botas y casco.' : person.type === 'esqui' ? 'Incluye botas y bastones.' : 'Incluye botas.'
            : person.mode === 'suelto' && person.type === 'esqui' ? 'Incluye bastones.' : '';
    return `
        ${includes ? `<p class="wizard-help">${includes}</p>` : ''}
        ${junior ? choiceGroup('Modalidad infantil', 'sport', [
            { value: 'Esquí', label: 'Esquí' }, { value: 'Snowboard', label: 'Snowboard' },
        ], person.sport) : ''}
        ${variants.length ? choiceGroup('Tipo de bota', 'variant', variants, person.variant) : ''}
        ${choiceGroup('Nivel', 'level', levels.map((level, index) => ({
            value: level, label: level, detail: mode.rates ? euros.format(charge(mode.rates[index])) : '',
        })), person.level)}
        <div class="dates wizard-group">
            <label>Talla de pie (EU) <input name="foot" type="number" min="18" max="54" step="0.5" inputmode="decimal" value="${person.foot}" required></label>
            <label>Altura aproximada (cm) <input name="height" type="number" min="50" max="230" inputmode="numeric" value="${person.height}" required></label>
        </div>`;
}

const packClothing = ['pantalón', 'chaqueta', 'guantes', 'gafas', 'casco'];
const extraComponents = {
    '1-17': (name) => [name.toLowerCase()],
    '1-18': (name) => [name.split(' (')[0].toLowerCase()],
    '2-5': (name) => [name.replace(' junior', '').toLowerCase()],
    '3-1': (name) => [name.toLowerCase()],
    '3-3': () => ['raquetas', 'bastones'],
};

function includedComponents(person) {
    const included = new Set(person.mode === 'pack' ? packClothing : []);
    if (person.type === 'junior' && person.mode === 'completo') included.add('casco');
    if (person.type === 'esqui' && ['completo', 'suelto', 'pack'].includes(person.mode)) included.add('bastones');
    return included;
}

function availableExtras(person) {
    const junior = person.type === 'junior' || person.age === 'junior';
    const included = includedComponents(person);
    return [...extrasByAge[junior ? 'junior' : 'adult'], ...commonExtras].flatMap((id) =>
        (rates[id].variants ?? [id === '2-7' ? 'Botas apreskí junior' : rates[id].name])
            .filter((name) => !extraComponents[id]?.(name).some((component) => included.has(component)))
            .map((name) => ({ id, name })),
    );
}

function equipmentSummary(person) {
    if (person.type === 'ropa') return equipment.ropa.label;
    const category = person.type === 'junior' ? person.sport + ' infantil' : equipment[person.type].label;
    return [category, chosenMode(person).label, person.variant, person.level].filter(Boolean).join(' · ');
}

function render(focus = true) {
    confirmation.hidden = true;
    next.disabled = false;
    back.hidden = state.step === 'dates';
    const person = state.people[state.index];
    const label = `Persona ${state.index + 1} de ${state.count}`;
    stage.textContent = {
        dates: '1 de 4 · Fechas',
        count: '2 de 4 · Grupo',
        equipment: '3 de 4 · Equipo por persona',
        extras: '3 de 4 · Equipo por persona',
        review: '4 de 4 · Resumen',
    }[state.step];
    switch (state.step) {
        case 'dates':
            panel.innerHTML = `
                <h2 tabindex="-1">Fechas de alquiler</h2>
                <div class="dates wizard-group">
                    <label>Recogida <input type="date" name="first" min="2026-11-01" max="2027-05-31" value="${state.first}" required></label>
                    <label>Devolución <input type="date" name="last" min="${state.first || '2026-11-01'}" max="2027-05-31" value="${state.last}" required></label>
                </div>
                <p class="wizard-help">Se cuentan los días de recogida y devolución.</p>`;
            next.textContent = 'Continuar';
            break;
        case 'count':
            panel.innerHTML = `
                <h2 tabindex="-1">¿Cuántos equipos necesitas?</h2>
                <p class="wizard-help">${formatDate(state.first)} – ${formatDate(state.last)} · ${state.days} ${state.days === 1 ? 'día' : 'días'}</p>
                <label class="count-field">Número de personas <input type="number" name="count" min="1" max="12" value="${state.count}" required></label>`;
            next.textContent = 'Elegir equipos';
            break;
        case 'equipment':
            panel.innerHTML = `
                <h2 tabindex="-1">${label}</h2>
                <fieldset class="wizard-group">
                    <legend>Tipo de equipo</legend>
                    <div class="choices">${choices('type', Object.entries(equipment).map(([value, { label }]) => ({ value, label })), person.type)}</div>
                </fieldset>
                <div id="equipo-detalles">${equipmentDetails(person)}</div>`;
            next.textContent = 'Ver ropa y accesorios';
            break;
        case 'extras': {
            const options = availableExtras(person);
            const included = [...includedComponents(person)];
            panel.innerHTML = `
                <p class="place">${label}</p>
                <h2 tabindex="-1">Ropa y accesorios</h2>
                ${included.length ? `<p class="wizard-help"><strong>Ya incluidos en tu equipo:</strong> ${included.join(', ')}.</p>` : ''}
                <p class="wizard-help">${person.type === 'ropa' ? 'Elige al menos un artículo.' : 'Puedes añadir artículos o continuar.'} Los importes corresponden a todo el periodo.</p>
                <fieldset class="wizard-group">
                    <legend>Qué quieres añadir</legend>
                    <div class="choices extras-choices">${options.map(({ id, name }, index) => `
                        <label class="choice"><input type="checkbox" name="extra" value="${index}" ${person.extras.some((extra) => extra.name === name && extra.id === id) ? 'checked' : ''}>
                        <span>${name}<small>+${euros.format(charge(id))}</small></span></label>`).join('')}</div>
                </fieldset>`;
            next.textContent = state.index === state.count - 1 ? 'Revisar reserva' : 'Siguiente persona';
            break;
        }
        case 'review':
            panel.innerHTML = `
                <h2 tabindex="-1">Resumen de la reserva</h2>
                <p class="wizard-help">${formatDate(state.first)} – ${formatDate(state.last)}</p>
                <ol class="people-summary">${state.people.map((entry, index) => `
                    <li>
                        <div><h3>Persona ${index + 1}</h3>
                            <p>${equipmentSummary(entry)}</p>
                            ${entry.type !== 'ropa' ? `<p>Talla ${entry.foot} EU · ${entry.height} cm</p>` : ''}
                            ${entry.extras.length ? `<p>${entry.extras.map(({ name }) => name).join(', ')}</p>` : ''}
                        </div>
                        <strong>${euros.format(equipmentPrice(entry) + extrasPrice(entry))}</strong>
                    </li>`).join('')}</ol>`;
            next.textContent = 'Simular reserva';
            break;
    }
    updateTotal();
    if (focus) panel.querySelector('h2').focus();
}

function updateTotal() {
    const total = state.people.reduce((sum, person) => sum + equipmentPrice(person) + extrasPrice(person), 0);
    totalOutput.value = total ? euros.format(total) : '—';
    if (state.step === 'extras') {
        const person = state.people[state.index];
        next.disabled = person.type === 'ropa' && !person.extras.length;
    }
}

form.addEventListener('input', ({ target }) => {
    if (state.step === 'dates' && target.name === 'first') {
        form.elements.last.min = target.value || '2026-11-01';
    }
    const person = state.people[state.index];
    if (state.step === 'equipment') {
        if (target.name === 'type') {
            person.type = target.value;
            person.mode = '';
            person.variant = '';
            person.level = '';
            person.sport = '';
            person.age = '';
            person.extras = [];
            document.querySelector('#equipo-detalles').innerHTML = equipmentDetails(person);
        }
        if (target.name === 'mode') {
            person.mode = target.value;
            person.variant = '';
            const mode = chosenMode(person);
            if (mode.rates && !mode.rates[skillLevels.indexOf(person.level)]) person.level = '';
            document.querySelector('#modalidad-detalles').innerHTML = modeDetails(person);
        }
        if (['level', 'sport', 'variant', 'age', 'foot', 'height'].includes(target.name)) {
            person[target.name] = target.value;
        }
        updateTotal();
    }
    if (state.step === 'extras') {
        const options = availableExtras(person);
        person.extras = [...panel.querySelectorAll('input:checked')].map((input) => options[Number(input.value)]);
        updateTotal();
    }
});

form.addEventListener('submit', (event) => {
    event.preventDefault();
    switch (state.step) {
        case 'dates': {
            const { first, last } = form.elements;
            state.first = first.value;
            state.last = last.value;
            state.days = (last.valueAsNumber - first.valueAsNumber) / dayInMilliseconds + 1;
            state.step = 'count';
            break;
        }
        case 'count':
            state.count = Number(form.elements.count.value);
            state.people = Array.from({ length: state.count }, (_, index) => state.people[index] ?? newPerson());
            if (!state.people[0].type && Object.hasOwn(equipment, startingType)) {
                state.people[0].type = startingType;
            }
            state.index = 0;
            state.step = 'equipment';
            break;
        case 'equipment': {
            const person = state.people[state.index];
            const options = availableExtras(person);
            person.extras = person.extras.filter((extra) => options.some((option) => option.id === extra.id && option.name === extra.name));
            state.step = 'extras';
            break;
        }
        case 'extras':
            if (state.index === state.count - 1) {
                state.step = 'review';
            } else {
                state.index++;
                state.step = 'equipment';
            }
            break;
        case 'review':
            confirmation.textContent = 'Reserva simulada. Total del alquiler: ' + totalOutput.value + '.';
            confirmation.hidden = false;
            confirmation.focus();
            return;
    }
    render();
});

back.addEventListener('click', () => {
    if (state.step === 'count') state.step = 'dates';
    else if (state.step === 'extras') state.step = 'equipment';
    else if (state.step === 'review') state.step = 'extras';
    else if (state.index === 0) state.step = 'count';
    else {
        state.index--;
        state.step = 'extras';
    }
    render();
});

render(false);
