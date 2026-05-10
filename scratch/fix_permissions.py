import odoorpc
import os
from dotenv import load_dotenv

load_dotenv()
host = os.getenv("ODOO_URL", "localhost").replace("http://", "").split(":")[0]
port = int(os.getenv("ODOO_URL", "8069").split(":")[-1])
db = os.getenv("ODOO_DB", "odoo")
user = os.getenv("ODOO_USERNAME", "admin")
password = os.getenv("ODOO_PASSWORD", "admin")

odoo = odoorpc.ODOO(host, port=port)
odoo.login(db, user, password)

try:
    # Get the group IDs
    account_user_group = odoo.env.ref('account.group_account_user').id
    account_manager_group = odoo.env.ref('account.group_account_manager').id
    technical_group = odoo.env.ref('base.group_no_one').id
    
    # Add the current user to these groups
    user_id = odoo.env.uid
    odoo.env['res.users'].write([user_id], {
        'groups_id': [(4, account_user_group), (4, account_manager_group), (4, technical_group)]
    })
    print("Successfully updated user permissions for Odoo.")
except Exception as e:
    print(f"Error updating permissions: {e}")
