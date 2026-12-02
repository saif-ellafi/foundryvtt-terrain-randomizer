const TR_MODULE = 'terrain-randomizer';
const TR_PACK = 'terrain-randomizer.terrain-randomizer-tables';
const TR_ZONE_COLORS = ['red', 'green', 'blue', 'purple', 'black', 'orange'];

let _trInZoneGen = false;

/* -------------------------------------------- */
/*  Helpers                                     */
/* -------------------------------------------- */

function _trMessageMode() {
    return game.settings.get('core', 'messageMode');
}

async function _trRollTotal(formula) {
    return (await new Roll(formula).evaluate()).total;
}

function _trResultText(result) {
    if (!result) return null;
    if (result.type === CONST.TABLE_RESULT_TYPES.DOCUMENT)
        return `@UUID[${result.documentUuid}]{${result.name}}`;
    return result.description || result.name;
}

function _trSelectField(name, label, options) {
    return `
    <div class="form-group">
        <label for="tr-${name}">${label}</label>
        <div class="form-fields">
            <select id="tr-${name}" name="${name}">${options}</select>
        </div>
    </div>`;
}

function _trOptions(choices, selected) {
    const esc = foundry.utils.escapeHTML;
    return choices.map(([value, label]) =>
        `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`
    ).join('');
}

function _trTableOptions(selected) {
    const names = game.tables.contents.map(t => t.name).sort((a, b) => a.localeCompare(b));
    return _trOptions([['', 'None'], ...names.map(n => [n, n])], selected);
}

async function _trDrawDescriptor(tableName) {
    const table = tableName ? game.tables.getName(tableName) : null;
    if (!table) return null;
    const {results} = await table.draw({displayChat: false});
    return _trResultText(results[0]);
}

async function _trTableLookup(tableName) {
    const worldTable = game.tables.getName(tableName);
    if (worldTable) return worldTable;
    const pack = game.packs.get(TR_PACK);
    const entry = (await pack.getIndex()).find(e => e.name === tableName);
    return entry ? pack.getDocument(entry._id) : null;
}

async function _trRollOn(tableName) {
    const table = await _trTableLookup(tableName);
    if (!table) throw new Error(`Terrain Randomizer | Table "${tableName}" not found`);
    const {results} = await table.roll();
    return _trResultText(results[0]);
}

async function _trClearDice() {
    await game.dice3d?.box.clearAll();
}

async function _trResetDiceScale() {
    await _trClearDice();
    game.dice3d?.box.scene?.scale.set(1, 1, 1);
}

async function _trDeleteMessage(message) {
    if (message && game.messages.has(message.id)) await message.delete();
}

// Wire the "Hide Zone Dice" button, also in the chat popout and notifications
Hooks.on('renderChatMessageHTML', (message, html) => {
    if (!message.getFlag(TR_MODULE, 'clearDice')) return;
    html.querySelector('button.tr-clear-dice')?.addEventListener('click', async (event) => {
        event.preventDefault();
        await _trClearDice();
        await _trDeleteMessage(message);
    });
});

/* -------------------------------------------- */
/*  Zone Generator                              */
/* -------------------------------------------- */

const TR_ZONE_LAYOUTS = {
    random: 'Random',
    upTo3: 'Up to 3 Zones',
    upTo4: 'Up to 4 Zones',
    upTo6: 'Up to 6 Zones',
    simple: 'Simple',
    complex: 'Complex',
    clutter: 'Cluttered'
};

const TR_ZONE_FORMULAS = {
    upTo3: '1d3',
    upTo4: '1d4',
    upTo6: '1d6',
    simple: '1d2+1',
    complex: '1d4+1',
    clutter: '1d3+3'
};

async function _trRollZoneCount(layout) {
    if (layout !== 'random') return _trRollTotal(TR_ZONE_FORMULAS[layout]);
    const areaSize = await _trRollTotal('1d6');
    if (areaSize <= 3) return _trRollTotal('1d3');
    if (areaSize <= 5) return _trRollTotal('1d4');
    return _trRollTotal('1d6');
}

// Small zones have 2 nodes, medium 3 and large 4
async function _trRollZoneNodes() {
    const size = await _trRollTotal('1d6');
    if (size === 1) return 2;
    if (size === 6) return 4;
    return 3;
}

async function terrainRandomizerZoneGen() {
    if (!game.dice3d) {
        ui.notifications.warn("Dice So Nice! Module not Enabled!");
        return;
    }
    if (!game.user.getFlag('dice-so-nice', 'settings')) {
        ui.notifications.warn("Please configure 3D Dice Settings in Dice So Nice! For the First Time");
        return;
    }
    if (!canvas.scene) {
        ui.notifications.warn("Terrain Randomizer: please view a Scene before generating zones");
        return;
    }

    const lastDice = game.user.getFlag(TR_MODULE, 'tr-dice-type') ?? 'd6';
    const diceTypes = ['d2', 'd4', 'd6', 'd8', 'd10', 'd12', 'd20'];
    const content = [
        _trSelectField('layout', 'Area Layout', _trOptions(Object.entries(TR_ZONE_LAYOUTS), 'random')),
        _trSelectField('table1', 'Random Table 1', _trTableOptions(game.user.getFlag(TR_MODULE, 'tr-z-random-table-1'))),
        _trSelectField('table2', 'Random Table 2', _trTableOptions(game.user.getFlag(TR_MODULE, 'tr-z-random-table-2'))),
        _trSelectField('dice', 'Dice Type', _trOptions(diceTypes.map(d => [d, d]), lastDice))
    ].join('');

    const data = await foundry.applications.api.DialogV2.input({
        window: {title: 'Zone Generator', icon: 'fa-solid fa-mountain'},
        position: {width: 420},
        content,
        ok: {label: 'Generate Zones', icon: 'fa-solid fa-dice'}
    });
    if (!data) return;
    const {layout, table1, table2, dice} = data;

    await game.user.update({
        [`flags.${TR_MODULE}`]: {
            'tr-z-random-table-1': table1,
            'tr-z-random-table-2': table2,
            'tr-dice-type': dice
        }
    });

    const zoneCount = await _trRollZoneCount(layout);
    const zoneNodes = [];
    for (let z = 0; z < zoneCount; z++)
        zoneNodes.push(await _trRollZoneNodes());

    // Terrain Randomizer relies on these scale values in order
    // to keep the dice closer to the center of the canvas
    _trInZoneGen = true;
    // Re-read after the user update above: flags are re-initialized as a fresh copy, and
    // Dice So Nice reads its settings from this live copy whenever it schedules the hide
    const dsnLive = game.user.getFlag('dice-so-nice', 'settings');
    const box = game.dice3d.box;
    const throwEngine = box.throwEngine ?? box;
    const oldHide = dsnLive.timeBeforeHide;
    const oldForce = throwEngine.throwingForce;
    await box.clearAll();
    const scale = Math.log10(canvas.dimensions.width) / 8;
    box.scene?.scale.set(scale, scale, scale);
    dsnLive.timeBeforeHide = 500000;
    throwEngine.throwingForce = 'strong';
    canvas.pan({
        x: canvas.dimensions.width / 2,
        y: canvas.dimensions.height / 2,
        scale: 0
    });

    let messageContent = `<h2>Area Layout: ${zoneCount} Zones</h2>`;
    const shows = [];
    for (const [i, nodes] of zoneNodes.entries()) {
        const color = TR_ZONE_COLORS[i];
        const table1output = await _trDrawDescriptor(table1);
        const table2output = await _trDrawDescriptor(table2);
        const zoneRoll = await new Roll(`${nodes}${dice}`).evaluate();
        zoneRoll.dice[0].options.appearance = {
            colorset: 'custom',
            foreground: '#FFFFFF',
            background: color,
            outline: '#000000',
            edge: color,
            system: 'standard'
        };
        shows.push(game.dice3d.showForRoll(zoneRoll));
        messageContent += `<div style="color:${color}">Zone ${i + 1}: ${nodes === 4 ? 'Large' : nodes === 3 ? 'Medium' : 'Small'}
            (${nodes} nodes - score ${zoneRoll.total})
            ${table1output ? `<div>- ${table1output}</div>` : ''}
            ${table2output ? `<div>- ${table2output}</div>` : ''}
        </div>${i < zoneNodes.length - 1 ? '<br>' : ''}`;
    }

    await ChatMessage.create({content: messageContent}, {messageMode: _trMessageMode()});
    if (!canvas.drawings.active)
        canvas.drawings.activate();

    Promise.allSettled(shows).then(async () => {
        if (ui.controls.tool?.name === 'select')
            canvas.drawings.activate({tool: 'freehand'});
        dsnLive.timeBeforeHide = oldHide;
        throwEngine.throwingForce = oldForce;
        const hideMessage = await ChatMessage.create({
            content: `<div><b>Draw zones!</b></div><button type="button" class="tr-clear-dice"><i class="fa-solid fa-eraser"></i> Click to Hide Zone Dice</button>`,
            whisper: [game.user.id],
            flags: {[TR_MODULE]: {clearDice: true}}
        });
        // on the next roll, restart scale if we are doing anything else than generating a zone
        Hooks.once('diceSoNiceRollStart', async () => {
            if (!_trInZoneGen) await _trResetDiceScale();
            await _trDeleteMessage(hideMessage);
        });
        _trInZoneGen = false;
    });
}

/* -------------------------------------------- */
/*  Terrain Decorator                           */
/* -------------------------------------------- */

const TR_DECO_COUNTS = {
    one: 'Just One',
    simple: 'Simple (1d2)',
    medium: 'Medium (1d4)',
    complex: 'Complex (1d6)'
};

const TR_DECO_COUNT_FORMULAS = {
    simple: '1d2',
    medium: '1d4',
    complex: '1d6'
};

const TR_DECO_TYPES = [
    'Hazard',
    'Block',
    'Distraction',
    'Hazard & Block',
    'Hazard & Distraction',
    'Block & Distraction',
    'Hazard & Block & Distraction'
];

async function terrainRandomizerHazardGen() {
    const content = [
        _trSelectField('count', 'How Many', _trOptions(Object.entries(TR_DECO_COUNTS), 'one')),
        _trSelectField('type', 'Hazard Type', _trOptions([['table', 'Random'], ...TR_DECO_TYPES.map(t => [t, t])], 'table')),
        _trSelectField('table1', 'Random Table 1', _trTableOptions(game.user.getFlag(TR_MODULE, 'tr-random-table-1'))),
        _trSelectField('table2', 'Random Table 2', _trTableOptions(game.user.getFlag(TR_MODULE, 'tr-random-table-2')))
    ].join('');

    const data = await foundry.applications.api.DialogV2.input({
        window: {title: 'Terrain Decorator', icon: 'fa-solid fa-biohazard'},
        position: {width: 420},
        content,
        ok: {label: 'Generate Decorations', icon: 'fa-solid fa-dice'}
    });
    if (!data) return;
    const {count, type, table1, table2} = data;

    await game.user.update({
        [`flags.${TR_MODULE}`]: {
            'tr-random-table-1': table1,
            'tr-random-table-2': table2
        }
    });

    const messageMode = _trMessageMode();
    const decoCount = count === 'one' ? 1 : await _trRollTotal(TR_DECO_COUNT_FORMULAS[count]);
    await ChatMessage.create({content: `Generating ${decoCount} Decorations!`}, {messageMode});

    for (let i = 1; i <= decoCount; i++) {
        const decoType = type === 'table' ? await _trRollOn('TR - Type') : type;
        const lowerType = decoType.toLowerCase();
        const affects = await _trRollOn('TR - AoE');
        const potency = await _trRollOn('TR - Potency');
        const triggers = await _trRollOn('TR - Temporality');
        const subtype = lowerType.includes('distraction') ? await _trRollOn('TR - Subtype') : null;
        const hazard = lowerType.includes('hazard') ? await _trRollOn('TR - Hazard') : null;
        const table1output = await _trDrawDescriptor(table1);
        const table2output = await _trDrawDescriptor(table2);
        await ChatMessage.create({
            content: `
            <h2>Zone Decoration (${i})</h2>
            <div><u>${decoType}</u></div>
            <div><b>Affects</b>: ${affects}</div>
            <div><b>With potency</b>: ${potency}</div>
            <div><b>That triggers</b>: ${triggers}</div>
            ${subtype ? `<div><b>Distraction Type</b>: ${subtype}</div>` : ''}
            ${hazard ? `<div><b>Hazard Special</b>: ${hazard}</div>` : ''}
            ${table1output ? `<div>- ${table1output}</div>` : ''}
            ${table2output ? `<div>- ${table2output}</div>` : ''}`
        }, {messageMode});
    }
}
