#!/usr/bin/env node
'use strict';

const os = require('os');

const WORKERS_COM_FOLGA = 2;
const LIMITADOR_PADRAO = 'nice -n 10';

const cargaDaMaquina = () => ({ carga: os.loadavg()[0], nucleos: os.availableParallelism() });

const maquinaCheia = ({ carga, nucleos }) => carga > nucleos;

function workersDaProva(env, medida) {
  if (env.PM_WORKERS) return Number(env.PM_WORKERS);
  return maquinaCheia(medida) ? 1 : WORKERS_COM_FOLGA;
}

const limitador = env => (env.PM_HEAVY_RUN || LIMITADOR_PADRAO).split(/\s+/).filter(Boolean);

const descreverACarga = medida => `carga ${Math.round(medida.carga * 10) / 10} em ${medida.nucleos} núcleos (${maquinaCheia(medida) ? 'máquina cheia' : 'com folga'})`;

if (require.main === module) {
  const medida = cargaDaMaquina();
  console.log(process.argv[2] === 'workers' ? workersDaProva(process.env, medida) : descreverACarga(medida));
}

module.exports = { cargaDaMaquina, descreverACarga, limitador, maquinaCheia, workersDaProva };
