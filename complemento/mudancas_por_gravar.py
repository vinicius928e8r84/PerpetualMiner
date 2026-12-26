from .estado_do_envio import RUNNING


class MudancasPorGravar:
    def __init__(self):
        self._mudancas = {}

    def guardar(self, job_id, mudanca):
        self._mudancas[job_id] = mudanca

    def esquecer(self, job_id):
        self._mudancas.pop(job_id, None)

    def aplicar(self, job_id, estado):
        if job_id in self._mudancas and estado.get("status") == RUNNING:
            self._mudancas[job_id](estado)
        return estado

    def gravar(self, fila):
        for job_id in list(self._mudancas):
            try:
                estado = fila.mudar(job_id, lambda estado: None)
            except Exception:
                continue
            fila.logger.info("Envio %s: o disco voltou, e o estado foi gravado (%s)", job_id, estado["status"])
