// Hisaab: multi-group expense tracker.
// All money calculations use integer paise.

"use strict";

const STORAGE_KEY = "hisaab_app_data_v2";
const LEGACY_STORAGE_KEY = "hisaab_app_data_v1";

const $ = id => document.getElementById(id);

const el = {
    groupSelect: $("groupSelect"),
    groupForm: $("groupForm"),
    newGroupName: $("newGroupName"),
    breadcrumbGroup: $("breadcrumbGroup"),

    memberForm: $("memberForm"),
    personName: $("personName"),
    peopleList: $("peopleList"),
    memberCount: $("memberCount"),
    paidBy: $("paidBy"),

    participantList: $("participantList"),
    selectAll: $("selectAllParticipants"),

    expenseForm: $("expenseForm"),
    description: $("expenseDescription"),
    category: $("expenseCategory"),
    amount: $("expenseAmount"),
    editingId: $("editingExpenseId"),
    expenseList: $("expenseList"),
    expenseCount: $("expenseCount"),

    settlementList: $("settlementList"),
    saveExpense: $("saveExpenseBtn"),
    cancelEdit: $("cancelEditBtn"),
    formTitle: $("expenseFormTitle"),
    toast: $("toast")
};

let state = {
    activeGroupId: null,
    groups: []
};

let toastTimer;


// --------------------
// Utility Functions
// --------------------

const makeId = prefix =>
    `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;

const activeGroup = () =>
    state.groups.find(g => g.id === state.activeGroupId) ||
    state.groups[0] ||
    null;

const node = (tag, cls = "", text = "") => {
    const n = document.createElement(tag);

    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;

    return n;
};

function money(value) {
    return Number(value || 0).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function initials(name) {
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(w => w[0].toUpperCase())
        .join("");
}

function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        el.toast.classList.remove("show");
    }, 2400);
}


// --------------------
// Data Management
// --------------------

function normalizeGroup(g) {
    const people = Array.isArray(g.people)
        ? g.people
            .filter(p => p && p.id && typeof p.name === "string")
            .map(p => ({
                id: p.id,
                name: p.name
            }))
        : [];

    const ids = new Set(people.map(p => p.id));

    const expenses = Array.isArray(g.expenses)
        ? g.expenses
            .filter(e => e && e.id)
            .map(e => ({
                id: e.id,
                description: String(e.description || "Expense"),
                category: String(e.category || "Other"),
                amount: Math.round(Number(e.amount || 0) * 100) / 100,
                paidBy: e.paidBy,

                splitBetween: Array.isArray(e.splitBetween)
                    ? e.splitBetween.filter(id => ids.has(id))
                    : people.map(p => p.id),

                createdAt: e.createdAt || new Date().toISOString()
            }))
            .filter(e => Number.isFinite(e.amount) && e.amount > 0)
        : [];

    return {
        id: g.id || makeId("g"),
        name: String(g.name || "My Squad").trim().slice(0, 40) || "My Squad",
        people,
        expenses
    };
}

function loadState() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (saved) {
            const data = JSON.parse(saved);

            state.groups = Array.isArray(data.groups)
                ? data.groups.map(normalizeGroup)
                : [];

            state.activeGroupId = data.activeGroupId;
        } else {
            const oldRaw = localStorage.getItem(LEGACY_STORAGE_KEY);

            if (oldRaw) {
                const old = JSON.parse(oldRaw);

                state.groups = [
                    normalizeGroup({
                        id: makeId("g"),
                        name: "My Squad",
                        people: old.people || [],
                        expenses: old.expenses || []
                    })
                ];
            }
        }
    } catch (err) {
        console.error("Could not load Hisaab data:", err);

        state = {
            activeGroupId: null,
            groups: []
        };
    }

    if (!state.groups.length) {
        state.groups = [
            normalizeGroup({
                id: makeId("g"),
                name: "College Squad",
                people: [],
                expenses: []
            })
        ];
    }

    if (!state.groups.some(g => g.id === state.activeGroupId)) {
        state.activeGroupId = state.groups[0].id;
    }
}

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        updateSummary();
    } catch (err) {
        console.error(err);
        toast("Could not save data. Check browser storage settings.");
    }
}


// --------------------
// Group Management
// --------------------

function renderGroupSelector() {
    el.groupSelect.replaceChildren();

    state.groups.forEach(g => {
        const o = node("option", "", g.name);

        o.value = g.id;
        o.selected = g.id === state.activeGroupId;

        el.groupSelect.appendChild(o);
    });

    el.breadcrumbGroup.textContent = activeGroup()?.name || "My Squad";
}

function createGroup(name) {
    const clean = name.trim();

    if (!clean) {
        return toast("Enter a name for your new group.");
    }

    if (state.groups.some(g => g.name.toLowerCase() === clean.toLowerCase())) {
        return toast("A group with that name already exists.");
    }

    const g = normalizeGroup({
        id: makeId("g"),
        name: clean,
        people: [],
        expenses: []
    });

    state.groups.push(g);
    state.activeGroupId = g.id;

    saveState();
    renderAll();

    el.newGroupName.value = "";

    toast(clean + " created.");
}


// --------------------
// Member Management
// --------------------

function addPerson(name) {
    const g = activeGroup();
    const clean = name.trim();

    if (!g) return;

    if (!clean) {
        return toast("Please enter a person's name.");
    }

    if (g.people.some(p => p.name.toLowerCase() === clean.toLowerCase())) {
        return toast("That person is already in this group.");
    }

    g.people.push({
        id: makeId("p"),
        name: clean
    });

    saveState();
    renderAll();

    toast(clean + " added to your squad.");
}

function removePerson(id) {
    const g = activeGroup();

    if (g.expenses.some(x =>
        x.paidBy === id || x.splitBetween.includes(id)
    )) {
        return toast("This person is part of an expense. Delete or edit that expense first.");
    }

    g.people = g.people.filter(p => p.id !== id);

    saveState();
    renderAll();

    toast("Person removed.");
}


// --------------------
// Participant Selection
// --------------------

function selectedParticipants() {
    return [
        ...el.participantList.querySelectorAll(
            'input[name="participants"]:checked'
        )
    ].map(x => x.value);
}

function renderParticipants(ids) {
    const g = activeGroup();

    el.participantList.replaceChildren();

    if (!g || !g.people.length) {
        el.participantList.appendChild(
            node("p", "form-note", "Add people to your squad first.")
        );

        return;
    }

    g.people.forEach(p => {
        const label = node("label", "participant-option");

        const cb = document.createElement("input");

        cb.type = "checkbox";
        cb.name = "participants";
        cb.value = p.id;
        cb.checked = ids.includes(p.id);

        label.append(cb, node("span", "", p.name));

        el.participantList.appendChild(label);
    });
}

function renderPeople() {
    const g = activeGroup();

    el.peopleList.replaceChildren();
    el.memberCount.textContent = g.people.length;

    el.paidBy.replaceChildren();

    const placeholder = node(
        "option",
        "",
        g.people.length ? "Choose who paid" : "Add people first"
    );

    placeholder.value = "";

    el.paidBy.appendChild(placeholder);

    if (!g.people.length) {
        const empty = node("div", "empty-state compact");

        empty.append(
            node("span", "empty-illustration", "♧"),
            node("p", "", "Add your friends to get started.")
        );

        el.peopleList.appendChild(empty);

        renderParticipants([]);

        return;
    }

    g.people.forEach(p => {
        const row = node("div", "person-row");
        const info = node("div", "person-info");
        const wrap = node("div");

        info.appendChild(
            node("div", "person-avatar", initials(p.name))
        );

        wrap.append(
            node("div", "person-name", p.name),
            node("div", "person-meta", "Group member")
        );

        info.appendChild(wrap);

        const remove = node("button", "icon-button", "×");

        remove.type = "button";
        remove.title = "Remove " + p.name;
        remove.setAttribute("aria-label", "Remove " + p.name);

        remove.addEventListener("click", () => removePerson(p.id));

        row.append(info, remove);

        el.peopleList.appendChild(row);

        const option = node("option", "", p.name);

        option.value = p.id;

        el.paidBy.appendChild(option);
    });

    renderParticipants(g.people.map(p => p.id));
}


// --------------------
// Expense Form
// --------------------

function resetExpenseForm() {
    el.expenseForm.reset();

    el.editingId.value = "";
    el.formTitle.textContent = "Add an expense";
    el.saveExpense.textContent = "＋ Save expense";

    el.cancelEdit.classList.add("hidden");

    const g = activeGroup();

    renderParticipants(g ? g.people.map(p => p.id) : []);

    el.selectAll.textContent = "Select all";
}

function saveExpense(event) {
    event.preventDefault();

    const g = activeGroup();

    const description = el.description.value.trim();
    const category = el.category.value.trim();
    const amount = Number(el.amount.value);
    const payer = el.paidBy.value;

    const participants = selectedParticipants();
    const editing = el.editingId.value;

    if (!g.people.length) {
        return toast("Add people before recording an expense.");
    }

    if (!description) {
        return toast("Please enter a description.");
    }

    if (!category) {
        return toast("Please enter a category.");
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        return toast("Enter an amount greater than ₹0.");
    }

    if (!g.people.some(p => p.id === payer)) {
        return toast("Please choose who paid.");
    }

    if (!participants.length) {
        return toast("Choose at least one person to split this expense.");
    }

    if (editing) {
        const expense = g.expenses.find(x => x.id === editing);

        if (!expense) {
            toast("Expense not found.");
            resetExpenseForm();
            return;
        }

        Object.assign(expense, {
            description,
            category,
            amount: Math.round(amount * 100) / 100,
            paidBy: payer,
            splitBetween: participants
        });

        toast("Expense updated.");
    } else {
        g.expenses.unshift({
            id: makeId("e"),
            description,
            category,
            amount: Math.round(amount * 100) / 100,
            paidBy: payer,
            splitBetween: participants,
            createdAt: new Date().toISOString()
        });

        toast("Expense added successfully.");
    }

    saveState();
    renderExpenses();
    renderSettlements();
    resetExpenseForm();
}

function editExpense(id) {
    const g = activeGroup();
    const x = g.expenses.find(e => e.id === id);

    if (!x) return;

    el.editingId.value = x.id;
    el.description.value = x.description;
    el.category.value = x.category || "Other";
    el.amount.value = x.amount;
    el.paidBy.value = x.paidBy;

    renderParticipants(x.splitBetween);

    el.formTitle.textContent = "Edit expense";
    el.saveExpense.textContent = "Save changes";

    el.cancelEdit.classList.remove("hidden");

    $("addExpensePanel").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    el.description.focus({
        preventScroll: true
    });
}

function deleteExpense(id) {
    const g = activeGroup();
    const x = g.expenses.find(e => e.id === id);

    if (!x || !confirm('Delete "' + x.description + '"?')) {
        return;
    }

    g.expenses = g.expenses.filter(e => e.id !== id);

    if (el.editingId.value === id) {
        resetExpenseForm();
    }

    saveState();
    renderExpenses();
    renderSettlements();

    toast("Expense deleted.");
}


// --------------------
// Expense Display
// --------------------

const categoryIcon = {
    Food: "🍽",
    Travel: "↗",
    Groceries: "🛒",
    Shopping: "◇",
    Stay: "⌂",
    Other: "₹"
};

function renderExpenses() {
    const g = activeGroup();
    const expenses = g.expenses;

    el.expenseList.replaceChildren();

    el.expenseCount.textContent =
        expenses.length +
        (expenses.length === 1 ? " expense" : " expenses");

    if (!expenses.length) {
        const empty = node("div", "empty-state");

        empty.append(
            node("span", "empty-illustration", "₹"),
            node("h3", "", "No expenses yet"),
            node("p", "", "Once someone pays for something, add it here.")
        );

        const add = node(
            "button",
            "text-button",
            "＋ Add your first expense"
        );

        add.type = "button";
        add.addEventListener("click", focusExpenseForm);

        empty.appendChild(add);
        el.expenseList.appendChild(empty);

        return;
    }

    expenses.forEach(x => {
        const payer = g.people.find(p => p.id === x.paidBy);

        const row = node("div", "expense-row");
        const details = node("div", "expense-details");
        const right = node("div", "expense-right");
        const actions = node("div", "expense-actions");

        details.append(
            node("div", "expense-title", x.description),

            node(
                "div",
                "expense-subtitle",
                "Paid by " +
                (payer ? payer.name : "Unknown") +
                " · Split between " +
                x.splitBetween.length +
                (x.splitBetween.length === 1 ? " person" : " people")
            ),

            node("span", "category-tag", x.category || "Other")
        );

        right.appendChild(
            node("div", "expense-amount", money(x.amount))
        );

        const edit = node("button", "small-action", "Edit");
        const del = node("button", "small-action delete", "Delete");

        edit.type = del.type = "button";

        edit.addEventListener("click", () => editExpense(x.id));
        del.addEventListener("click", () => deleteExpense(x.id));

        actions.append(edit, del);
        right.appendChild(actions);

        row.append(
            node("div", "expense-symbol", categoryIcon[x.category] || "₹"),
            details,
            right
        );

        el.expenseList.appendChild(row);
    });
}


// --------------------
// Balance Calculation
// --------------------

// Positive balance means a member should receive.
// Negative balance means they should pay.

function calculateBalances(g) {
    const balances = new Map(
        g.people.map(p => [p.id, 0])
    );

    g.expenses.forEach(x => {
        const participants = x.splitBetween.filter(
            id => balances.has(id)
        );

        if (!participants.length || !balances.has(x.paidBy)) {
            return;
        }

        const total = Math.round(x.amount * 100);

        const share = Math.floor(total / participants.length);

        const remainder = total - share * participants.length;

        balances.set(
            x.paidBy,
            balances.get(x.paidBy) + total
        );

        participants.forEach((id, i) => {
            balances.set(
                id,
                balances.get(id) - share - (i < remainder ? 1 : 0)
            );
        });
    });

    return balances;
}


// --------------------
// Minimum Settlement Calculation
// --------------------

// Exact minimum-transfer search.
// It tries each distinct opposite-sign pairing,
// memoizes balance states, and keeps the solution
// with the fewest transfers.

function calculateMinimumSettlements(g) {
    const balancesMap = calculateBalances(g);

    const ids = [];
    const initial = [];

    for (const [id, balance] of balancesMap) {
        if (balance !== 0) {
            ids.push(id);
            initial.push(balance);
        }
    }

    if (!initial.length) {
        return {
            balancesMap,
            transfers: []
        };
    }

    const memo = new Map();

    function solve(values) {
        let first = 0;

        while (first < values.length && values[first] === 0) {
            first++;
        }

        if (first === values.length) {
            return [];
        }

        const key = values.join(",");

        if (memo.has(key)) {
            return memo.get(key);
        }

        let best = null;

        const tried = new Set();

        for (let j = first + 1; j < values.length; j++) {
            const a = values[first];
            const b = values[j];

            if (a * b >= 0 || tried.has(b)) {
                continue;
            }

            tried.add(b);

            const amount = Math.min(
                Math.abs(a),
                Math.abs(b)
            );

            const next = values.slice();

            // Update BOTH balances correctly.

            next[first] = a + (a < 0 ? amount : -amount);
            next[j] = b + (b < 0 ? amount : -amount);

            const rest = solve(next);

            const transfer = a < 0
                ? {
                    from: ids[first],
                    to: ids[j],
                    amount
                }
                : {
                    from: ids[j],
                    to: ids[first],
                    amount
                };

            const candidate = [transfer, ...rest];

            if (best === null || candidate.length < best.length) {
                best = candidate;
            }

            if (a + b === 0) {
                break;
            }
        }

        const answer = best || [];

        memo.set(key, answer);

        return answer;
    }

    return {
        balancesMap,
        transfers: solve(initial)
    };
}


// --------------------
// Settlement Display
// --------------------

function renderSettlements() {
    const g = activeGroup();

    el.settlementList.replaceChildren();

    if (!g.people.length || !g.expenses.length) {
        const empty = node("div", "empty-state compact");

        empty.append(
            node("span", "empty-illustration", "✓"),
            node("p", "", "Add expenses to see who owes whom.")
        );

        el.settlementList.appendChild(empty);

        updateSummary();

        return;
    }

    const result = calculateMinimumSettlements(g);

    if (!result.transfers.length) {
        const empty = node("div", "empty-state compact");

        empty.append(
            node("span", "empty-illustration", "✓"),
            node("h3", "", "Everyone is settled!"),
            node("p", "", "No payments are needed right now.")
        );

        el.settlementList.appendChild(empty);
    } else {
        result.transfers.forEach(t => {
            const from = g.people.find(p => p.id === t.from);
            const to = g.people.find(p => p.id === t.to);

            const row = node("div", "settlement-row");
            const names = node("div", "settlement-people");

            names.append(
                node("strong", "", from?.name || "Someone"),
                node("span", "settlement-arrow", " → "),
                node("strong", "", to?.name || "Someone")
            );

            row.append(
                names,
                node("div", "settlement-amount", money(t.amount / 100))
            );

            el.settlementList.appendChild(row);
        });
    }

    updateSummary();
}


// --------------------
// Dashboard Summary
// --------------------

function updateSummary() {
    const g = activeGroup();

    if (!g) return;

    const spent = g.expenses.reduce(
        (sum, x) => sum + Math.round(x.amount * 100),
        0
    );

    const balances = calculateBalances(g);

    let owed = 0;
    let owing = 0;

    balances.forEach(b => {
        if (b > 0) owed += b;
        if (b < 0) owing += Math.abs(b);
    });

    $("netBalance").textContent = money(spent / 100);

    $("netCaption").textContent =
        g.expenses.length +
        (g.expenses.length === 1
            ? " expense recorded"
            : " expenses recorded");

    $("youOwe").textContent = money(owing / 100);
    $("youAreOwed").textContent = money(owed / 100);
}


// --------------------
// Main Render Functions
// --------------------

function renderAll() {
    renderGroupSelector();
    renderPeople();
    renderExpenses();
    renderSettlements();
    updateSummary();
}

function focusExpenseForm() {
    $("addExpensePanel").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    el.description.focus({
        preventScroll: true
    });
}


// --------------------
// Event Listeners
// --------------------

el.groupForm.addEventListener("submit", e => {
    e.preventDefault();
    createGroup(el.newGroupName.value);
});

el.groupSelect.addEventListener("change", () => {
    state.activeGroupId = el.groupSelect.value;

    saveState();
    resetExpenseForm();
    renderAll();
});

el.memberForm.addEventListener("submit", e => {
    e.preventDefault();

    addPerson(el.personName.value);

    el.personName.value = "";
});

el.expenseForm.addEventListener("submit", saveExpense);

el.cancelEdit.addEventListener("click", resetExpenseForm);

el.selectAll.addEventListener("click", () => {
    const checks = [
        ...el.participantList.querySelectorAll(
            'input[name="participants"]'
        )
    ];

    const check = checks.some(x => !x.checked);

    checks.forEach(x => {
        x.checked = check;
    });

    el.selectAll.textContent = check ? "Clear all" : "Select all";
});

$("openExpenseTop").addEventListener("click", focusExpenseForm);


// --------------------
// App Initialization
// --------------------

loadState();
renderAll();
