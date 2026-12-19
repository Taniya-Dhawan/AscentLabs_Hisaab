# Hisaab — Split Expenses Simply

Hisaab is a responsive, browser-based group expense tracker that makes splitting shared expenses simple. Users can create multiple groups, manage members, record shared expenses, and calculate who owes whom with a minimum number of transactions.

## Features

- **Multiple Groups:** Create and switch between multiple independent expense groups.
- **Member Management:** Add group members and prevent removal while a member is associated with an existing expense.
- **Expense Tracking:** Record expenses with a description, custom category, amount, payer, and selected participants.
- **Edit and Delete:** Update or remove previously recorded expenses.
- **Equal Expense Splitting:** Automatically divide expenses equally among selected participants.
- **Accurate Calculations:** Perform monetary calculations using integer paise to avoid floating-point precision issues.
- **Remainder Distribution:** Distribute leftover paise deterministically when an amount cannot be divided equally.
- **Minimum-Transfer Settlement:** Calculate a settlement plan that minimizes the number of transactions using recursive search and memoization.
- **Local Data Persistence:** Save groups, members, and expenses in browser LocalStorage.
- **Legacy Data Migration:** Migrate previously saved single-group data from `hisaab_app_data_v1`.
- **Responsive Design:** Adapt the interface for different screen sizes.

## Technology Stack

1. HTML5: Application structure 
2. CSS3: Styling and responsive layout 
3. JavaScript (Vanilla JS): Application logic and calculations 
4. LocalStorage: Browser-based data persistence 

## How to Run Locally

No backend, external database, or build tools are required.

1. Clone or download this repository.
2. Keep `index.html`, `style.css`, and `script.js` in the same folder.
3. Open `index.html` in your browser.

Alternatively, open the project folder in Visual Studio Code and run it using the Live Server extension.

## How Expense Splitting Works

1. Create a group and add its members.
2. Enter an expense description, category, and amount.
3. Select the person who paid for the expense.
4. Choose the members among whom the expense should be divided.
5. Save the expense.
6. Hisaab automatically updates balances and calculates the settlement transactions.

**Custom Expense Categories:** Categories are entered as free text, allowing users to choose categories such as Food, Travel, Entertainment, Shopping, Medical, or any other category they need.

## Settlement Algorithm

Hisaab calculates balances using integer paise.

- A positive balance means a member should receive money.
- A negative balance means a member needs to pay money.
- A zero balance means the member has no outstanding amount.

The settlement routine uses recursive exhaustive search with memoization. It tries distinct pairings between members with opposite-sign balances and retains the solution requiring the fewest transfers.

Each transfer settles at least one outstanding balance. For `k` members with non-zero balances, the algorithm produces no more than `k - 1` transfers.

The exact search has exponential worst-case complexity, making it suitable for normal small-to-medium friend groups.

## Data Storage

Hisaab uses the browser's LocalStorage to save application data.

- Current storage key: `hisaab_app_data_v2`
- Legacy storage key: `hisaab_app_data_v1`

Data remains available after refreshing the page in the same browser and on the same device.

**Note:** Data is stored locally and is not synchronized across different browsers or devices. Clearing browser site data may permanently remove saved application data.

## Testing Checklist

The following scenarios can be used to verify the application's functionality:

1. Create multiple groups and verify that their data remains independent.
2. Add multiple members and record expenses paid by different members.
3. Refresh the browser and verify that saved data persists.
4. Edit and delete expenses and verify that balances update correctly.
5. Split ₹100 among three participants and verify remainder paise distribution.
6. Verify that all member balances sum to zero.
7. Verify that the number of settlement transactions does not exceed `k - 1`, where `k` is the number of members with non-zero balances.
8. Verify that a member cannot be removed while referenced by an expense.

## Project Links

- GitHub Repository: https://github.com/Taniya-Dhawan/AscentLabs_Hisaab
- Live Demo: https://hisaab-expense-splitter.netlify.app

**Hisaab — Making shared expenses easier to manage.**
## Screenshots

### Dashboard
![Hisaab Dashboard](dashboard.png)

### Expense Tracking
![Expense Tracking](expenses.png)

### Settlement Summary
![Settlement Summary](settlement.png)
