'use strict';

const { apagadaNaoVoltaComOChromeSync, rodarCenarios } = require('./explorador_do_sync');

rodarCenarios([() => apagadaNaoVoltaComOChromeSync('atrasado')]);
