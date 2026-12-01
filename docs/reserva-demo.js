const form = document.querySelector('#simulador');
const { recogida, devolucion, tipo } = form.elements;
const products = Array.from(form.querySelectorAll('.item'), (row) => ({
    quantity: row.querySelector('input'),
    price: row.querySelector('output'),
    rates: row.dataset.rates.split(',').map(Number),
}));
const categories = [...form.querySelectorAll('.category')];
const selection = document.querySelector('#seleccion');
const period = document.querySelector('#periodo');
const totalOutput = document.querySelector('#total');
const confirmButton = form.querySelector('button');
const confirmation = document.querySelector('#confirmacion');
const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const dayInMilliseconds = 86_400_000;

function updatePrices() {
    devolucion.min = recogida.value || recogida.min;
    const days = (devolucion.valueAsNumber - recogida.valueAsNumber) / dayInMilliseconds + 1;
    const validPeriod = Number.isInteger(days) && days > 0 && recogida.validity.valid && devolucion.validity.valid;
    const dayLabel = days === 1 ? '1 día' : days + ' días';
    let total = 0;
    let units = 0;

    for (const { quantity, price, rates } of products) {
        const amount = validPeriod ? rates[Math.min(days, 3) - 1] + Math.max(0, days - 3) * rates[3] : rates[0];
        price.value = validPeriod ? euros.format(amount) : 'Desde ' + euros.format(amount) + ' / día';
        quantity.disabled = !validPeriod;
        if (validPeriod && quantity.validity.valid) {
            const count = Number(quantity.value);
            units += count;
            total += amount * count;
        }
    }

    period.textContent = validPeriod
        ? dayLabel + ' de alquiler. El precio indicado es por artículo para todo el periodo.'
        : 'Elige las dos fechas. También se cobra el día de devolución.';
    selection.textContent = units === 1
        ? '1 unidad en tu selección.'
        : units > 1 ? units + ' unidades en tu selección.' : '';
    totalOutput.value = validPeriod ? euros.format(total) : '—';
    const invalidQuantity = products.some(({ quantity }) => !quantity.validity.valid);
    confirmButton.disabled = !validPeriod || total === 0 || invalidQuantity;
    confirmation.hidden = true;
}

function showCategory() {
    for (const section of categories) {
        section.hidden = section.id !== tipo.value;
    }
}

function categoryFromLink() {
    tipo.value = location.hash.slice(1);
    showCategory();
}

tipo.addEventListener('change', () => {
    showCategory();
    history.replaceState(null, '', tipo.value ? '#' + tipo.value : location.pathname + location.search);
});
window.addEventListener('hashchange', categoryFromLink);
categoryFromLink();
form.addEventListener('input', updatePrices);
form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (confirmButton.disabled) return;
    confirmation.textContent = 'Reserva simulada. Total del alquiler: ' + totalOutput.value + '.';
    confirmation.hidden = false;
    confirmation.focus();
});
updatePrices();
