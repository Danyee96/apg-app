import os,pathlib,sqlite3,subprocess
from integration import main

def check(base,database,password):
 # Isolate the approval inbox from pending entries in the copied workspace.
 with sqlite3.connect(database) as db:
  for table in ('incoming_submissions','delivery_submissions','cash_collection_submissions'):
   if db.execute("SELECT 1 FROM sqlite_master WHERE name=?",(table,)).fetchone():
    db.execute(f"UPDATE {table} SET status='discarded' WHERE status='pending'")
 subprocess.run(['node',str(pathlib.Path(__file__).with_suffix('.mjs'))],env=dict(os.environ,APG_TEST_URL=base.split('/api.php?')[0],APG_TEST_PASSWORD=password,APG_TEST_DATABASE=str(database)),check=True)
if __name__=='__main__':main(check)
