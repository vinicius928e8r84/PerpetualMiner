import sys

if sys.platform == "darwin":
    from tela_mac import *  # noqa: F401,F403
else:
    from tela_windows import *  # noqa: F401,F403
