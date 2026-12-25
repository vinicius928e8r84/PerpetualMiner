import plistlib
import signal
import subprocess
import sys

with open(sys.argv[1], "rb") as arquivo:
    plano = plistlib.load(arquivo)
filho = None
parar = False


def tratar(sinal, quadro):
    global parar
    parar = sinal == signal.SIGTERM
    filho.terminate()


filho = subprocess.Popen(plano["ProgramArguments"])
signal.signal(signal.SIGTERM, tratar)
signal.signal(signal.SIGUSR1, tratar)
while True:
    filho.wait()
    if parar:
        break
    filho = subprocess.Popen(plano["ProgramArguments"])
