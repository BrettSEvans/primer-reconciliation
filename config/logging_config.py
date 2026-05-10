import logging
import os
from logging.handlers import RotatingFileHandler

def setup_logging(log_dir='logs', log_name='app.log', backup_count=5):
    """
    Sets up a logger that rotates the log file at each startup, 
    keeping the last 5 runs as separate files.
    """
    if not os.path.exists(log_dir):
        os.makedirs(log_dir)
    
    log_path = os.path.join(log_dir, log_name)
    
    # Use RotatingFileHandler with a high maxBytes so it doesn't rotate mid-run
    # but we will force a rollover at startup.
    handler = RotatingFileHandler(log_path, backupCount=backup_count)
    
    # If the file already exists, rotate it so this run starts fresh
    if os.path.exists(log_path) and os.path.getsize(log_path) > 0:
        handler.doRollover()
        
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
        handlers=[
            handler,
            logging.StreamHandler()
        ]
    )
    
    logger = logging.getLogger("PrimerReconciliation")
    logger.info("--- New Run Started ---")
    return logger
