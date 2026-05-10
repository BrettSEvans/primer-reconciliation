import odoorpc
import logging

logger = logging.getLogger(__name__)

class OdooAgent:
    def __init__(self, host: str, port: int, db: str, user: str, password: str):
        logger.info(f"Connecting to Odoo at {host}:{port} for db {db}...")
        self.odoo = odoorpc.ODOO(host, port=port)
        self.odoo.login(db, user, password)
        logger.info("Connected to Odoo successfully.")

    def create_vendor_bill(self, invoice_data):
        """Creates a vendor bill (account.move) in Odoo from the structured invoice data."""
        AccountMove = self.odoo.env['account.move']
        ResPartner = self.odoo.env['res.partner']
        
        # 1. Find or create the vendor
        vendor_name = invoice_data.vendor_name
        partner_ids = ResPartner.search([('name', 'ilike', vendor_name)])
        if partner_ids:
            partner_id = partner_ids[0]
        else:
            partner_id = ResPartner.create({'name': vendor_name, 'is_company': True})
            
        # 2. Prepare the invoice lines
        invoice_lines = []
        for item in invoice_data.line_items:
            # We assume a default expense account. In a real scenario, this would be mapped.
            invoice_lines.append((0, 0, {
                'name': item.description,
                'quantity': item.quantity,
                'price_unit': item.unit_price,
            }))
            
        # 3. Create the account.move
        move_vals = {
            'move_type': 'in_invoice', # Vendor Bill
            'partner_id': partner_id,
            'invoice_date': invoice_data.date,
            'ref': invoice_data.invoice_number,
            'invoice_line_ids': invoice_lines,
        }
        
        move_id = AccountMove.create(move_vals)
        logger.info(f"Created Vendor Bill ID: {move_id} for Vendor: {vendor_name}")
        return move_id

    def get_open_bills(self):
        """Fetches posted, unpaid vendor bills."""
        AccountMove = self.odoo.env['account.move']
        domain = [
            ('move_type', '=', 'in_invoice'),
            ('state', 'in', ['draft', 'posted']),
            ('payment_state', 'in', ['not_paid', 'partial'])
        ]
        move_ids = AccountMove.search(domain)
        moves = AccountMove.read(move_ids, ['name', 'partner_id', 'amount_residual', 'invoice_date', 'ref'])
        return moves

    def create_bank_statement(self, statement_lines, journal_id):
        """Creates an account.bank.statement with lines."""
        # For Odoo 17+, bank statement handling is mostly done via account.bank.statement.line
        # which automatically creates the statements, but let's stick to simple line creation
        BankStatementLine = self.odoo.env['account.bank.statement.line']
        
        line_ids = []
        for line in statement_lines:
            line_vals = {
                'date': line.get('Date'),
                'payment_ref': line.get('Description'),
                'amount': float(line.get('Amount', 0.0)),
                'journal_id': journal_id
            }
            line_id = BankStatementLine.create(line_vals)
            line_ids.append(line_id)
            
        logger.info(f"Created {len(line_ids)} bank statement lines.")
        return line_ids
        
    def reconcile_statement_line_with_invoice(self, statement_line_id, invoice_id):
        """
        Reconciles a bank statement line with an open invoice using Odoo's reconciliation widget logic.
        In Odoo 16+, reconciliation uses account.reconcile.model or manual reconciliation wizard.
        The exact RPC call depends on the version, but generally you match the move lines.
        """
        # This is a complex API in Odoo 16+. For now, we will print the matching intention.
        # A true integration uses the reconcile method on account.move.line.
        logger.info(f"Instruction to reconcile Statement Line ID: {statement_line_id} with Invoice ID: {invoice_id}")
        
        # Skeleton of standard manual reconciliation in Odoo:
        # statement_move_line = get_statement_move_line()
        # invoice_move_line = get_invoice_receivable_payable_line()
        # (statement_move_line + invoice_move_line).reconcile()
        pass
