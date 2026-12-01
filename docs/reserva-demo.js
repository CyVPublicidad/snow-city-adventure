const form = document.querySelector('#simulador');
const panel = document.querySelector('#paso');
const back = document.querySelector('#volver');
const next = document.querySelector('#avanzar');
const totalOutput = document.querySelector('#total');
const confirmation = document.querySelector('#confirmacion');
const rates = JSON.parse(document.querySelector('#tarifas').textContent);
const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const dateFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'UTC' });
const dayInMilliseconds = 86_400_000;
const equipment = {
    esqui: { label: 'Esquí', levels: { Principiante: '1-1', Avanzado: '1-2', Experto: '1-3' } },
    snowboard: { label: 'Snowboard', levels: { Principiante: '1-9', Avanzado: '1-10' } },
    junior: { label: 'Infantil', levels: { Principiante: '2-1', Avanzado: '2-1', Experto: '2-1' } },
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

const newPerson = () => ({ type: '', level: '', sport: '', foot: '', height: '', extras: [] });
const charge = (id) => {
    const values = rates[id].rates;
    return values[Math.min(state.days, 3) - 1] + Math.max(0, state.days - 3) * values[3];
};
const equipmentPrice = (person) => person.level ? charge(equipment[person.type].levels[person.level]) : 0;
const extrasPrice = (person) => person.extras.reduce((sum, extra) => sum + charge(extra.id), 0);
const formatDate = (date) => dateFormat.format(new Date(date + 'T00:00:00Z'));

function choices(name, options, selected, required = true) {
    return options.map(({ value, label, detail = '' }) => `
        <label class="choice">
            <input type="radio" name="${name}" value="${value}" ${value === selected ? 'checked' : ''} ${required ? 'required' : ''}>
            <span>${label}${detail ? `<small>${detail}</small>` : ''}</span>
        </label>`).join('');
}

function equipmentDetails(person) {
    if (!person.type) return '';
    const options = Object.entries(equipment[person.type].levels).map(([level, id]) => ({
        value: level, label: level, detail: person.type === 'junior' ? '' : euros.format(charge(id)),
    }));
    return `
        ${person.type === 'junior' ? `
        <fieldset class="wizard-group">
            <legend>Modalidad infantil</legend>
            <div class="choices">${choices('sport', [{ value: 'Esquí', label: 'Esquí' }, { value: 'Snowboard', label: 'Snowboard' }], person.sport)}</div>
            <p class="wizard-help">Equipo con botas y casco · ${euros.format(charge('2-1'))} para todo el periodo.</p>
        </fieldset>` : ''}
        <fieldset class="wizard-group">
            <legend>Nivel</legend>
            <div class="choices">${choices('level', options, person.level)}</div>
            ${person.type === 'snowboard' ? '<p class="wizard-help">La tarifa de snowboard ofrece principiante y avanzado.</p>' : ''}
        </fieldset>
        <div class="dates wizard-group">
            <label>Talla de pie (EU) <input name="foot" type="number" min="18" max="54" step="0.5" inputmode="decimal" value="${person.foot}" required></label>
            <label>Altura aproximada (cm) <input name="height" type="number" min="50" max="230" inputmode="numeric" value="${person.height}" required></label>
        </div>`;
}

function availableExtras(person) {
    const junior = person.type === 'junior';
    return [...extrasByAge[junior ? 'junior' : 'adult'], ...commonExtras].flatMap((id) =>
        (rates[id].variants ?? [id === '2-7' ? 'Botas apreskí junior' : rates[id].name])
            .filter((name) => !(name === 'Casco' && junior) && !(name === 'Bastones' && person.type === 'esqui'))
            .map((name) => ({ id, name })),
    );
}

function render(focus = true) {
    confirmation.hidden = true;
    next.disabled = false;
    back.hidden = state.step === 'dates';
    const person = state.people[state.index];
    const label = `Persona ${state.index + 1} de ${state.count}`;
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
            panel.innerHTML = `
                <p class="place">${label}</p>
                <h2 tabindex="-1">Ropa y accesorios</h2>
                <p class="wizard-help">Opcionales. Los importes corresponden a todo el periodo.</p>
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
                            <p>${entry.type === 'junior' ? entry.sport + ' infantil' : equipment[entry.type].label} · ${entry.level}</p>
                            <p>Talla ${entry.foot} EU · ${entry.height} cm</p>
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
}

form.addEventListener('input', ({ target }) => {
    if (state.step === 'dates' && target.name === 'first') {
        form.elements.last.min = target.value || '2026-11-01';
    }
    const person = state.people[state.index];
    if (state.step === 'equipment') {
        if (target.name === 'type') {
            person.type = target.value;
            person.level = '';
            person.sport = '';
            person.extras = [];
            document.querySelector('#equipo-detalles').innerHTML = equipmentDetails(person);
        }
        if (['level', 'sport', 'foot', 'height'].includes(target.name)) {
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
            if (!state.people[0].type && ['esqui', 'snowboard', 'junior'].includes(startingType)) {
                state.people[0].type = startingType;
            }
            state.index = 0;
            state.step = 'equipment';
            break;
        case 'equipment':
            state.step = 'extras';
            break;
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
