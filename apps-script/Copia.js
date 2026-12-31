/**
 * Séries em Dia: cópia de segurança da planilha
 *
 * Toda semana, numa pasta particular do Drive do usuário. Para ligar, executar
 * ativarCopiaSemanal() uma vez no editor e autorizar.
 */

const COPIA = {
  PASTA: 'Séries em Dia: cópias da planilha',
  PREFIXO: 'Séries em Dia, cópia de ',
  MANTER: 8,   // cópias guardadas: cerca de dois meses
  PROP_PASTA: 'COPIAS_PASTA_ID',
  PROP_LISTA: 'COPIAS_IDS',
};

/** Liga a cópia toda semana, no domingo de madrugada, e já faz a primeira. Rodar de novo não duplica o gatilho. */
function ativarCopiaSemanal() {
  desativarCopiaSemanal();
  ScriptApp.newTrigger('copiarPlanilhaSemanal').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).create();
  copiarPlanilhaSemanal();
}

/** Desliga a cópia. As que já existem ficam no Drive. */
function desativarCopiaSemanal() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'copiarPlanilhaSemanal') ScriptApp.deleteTrigger(t);
  });
}

/**
 * Rotina do gatilho. Se falhar, o erro sobe e o Google avisa por e-mail.
 * Só vão para a lixeira cópias que esta rotina criou: os IDs ficam numa propriedade do script.
 */
function copiarPlanilhaSemanal() {
  const props = PropertiesService.getScriptProperties();
  const nome = COPIA.PREFIXO + Utilities.formatDate(new Date(), 'America/Fortaleza', 'yyyy-MM-dd HH:mm');
  const copia = DriveApp.getFileById(propriedade_(CONFIG.PROPRIEDADES.PLANILHA)).makeCopy(nome, pastaCopias_(props));
  const ids = JSON.parse(props.getProperty(COPIA.PROP_LISTA) || '[]').concat(copia.getId());
  props.setProperty(COPIA.PROP_LISTA, JSON.stringify(ids));   // anota antes de limpar: se parar aqui, nada se perde
  const antigas = ids.slice(0, -COPIA.MANTER);
  antigas.forEach(function (id) {
    try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* já apagada à mão */ }
  });
  props.setProperty(COPIA.PROP_LISTA, JSON.stringify(ids.slice(-COPIA.MANTER)));
  console.log('Cópia feita. Guardadas: ' + Math.min(ids.length, COPIA.MANTER) + '. Para a lixeira: ' + antigas.length + '.');
}

/** Pasta só das cópias, particular. É criada na primeira vez, ou se a anterior foi apagada. */
function pastaCopias_(props) {
  const id = props.getProperty(COPIA.PROP_PASTA);
  try {
    const pasta = id && DriveApp.getFolderById(id);
    if (pasta && !pasta.isTrashed()) return pasta;
  } catch (e) { /* apagada de vez: cria outra */ }
  const nova = DriveApp.createFolder(COPIA.PASTA);
  props.setProperty(COPIA.PROP_PASTA, nova.getId());
  return nova;
}
