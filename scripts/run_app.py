import subprocess
import time
import os
import sys

def run_app():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    backend_dir = os.path.join(base_dir, 'backend')
    frontend_dir = os.path.join(base_dir, 'frontend')

    print('Starting Backend on 127.0.0.1:8000...')
    venv_python = os.path.join(backend_dir, 'venv', 'Scripts', 'python.exe')
    python_exe = venv_python if os.path.exists(venv_python) else sys.executable
    
    backend_proc = subprocess.Popen(
        [python_exe, '-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '8000'],
        cwd=backend_dir
    )

    print('Starting Frontend on 127.0.0.1:5173...')
    frontend_proc = subprocess.Popen(
        ['npm.cmd', 'run', 'dev', '--', '--host', '127.0.0.1', '--port', '5173'],
        cwd=frontend_dir
    )

    try:
        while True:
            time.sleep(1)
            # Check if processes are still running
            if backend_proc.poll() is not None:
                print("Backend process died.")
                break
            if frontend_proc.poll() is not None:
                print("Frontend process died.")
                break
    except KeyboardInterrupt:
        print("Stopping servers...")
    finally:
        backend_proc.terminate()
        frontend_proc.terminate()

if __name__ == '__main__':
    run_app()
