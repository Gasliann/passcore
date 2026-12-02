import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import type { BusinessBranchActivity } from './business-report';

const chartNamespace = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
const drawingNamespace = 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';
const relationshipNamespace = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function escapeXml(value: string) {
  return value
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;')
    .replace(/'/gu, '&apos;');
}

function stringCache(values: string[]) {
  return `<c:strCache><c:ptCount val="${values.length}"/>${values.map((value, index) =>
    `<c:pt idx="${index}"><c:v>${escapeXml(value)}</c:v></c:pt>`
  ).join('')}</c:strCache>`;
}

function numberCache(values: number[]) {
  return `<c:numCache><c:formatCode>0</c:formatCode><c:ptCount val="${values.length}"/>${values.map((value, index) =>
    `<c:pt idx="${index}"><c:v>${value}</c:v></c:pt>`
  ).join('')}</c:numCache>`;
}

function chartTitle(title: string) {
  return `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr/></a:pPr><a:r><a:rPr lang="es-MX" sz="1400" b="1"/><a:t>${escapeXml(title)}</a:t></a:r><a:endParaRPr lang="es-MX"/></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`;
}

function chartSeries(
  index: number,
  label: string,
  valueColumn: string,
  values: number[],
  activity: BusinessBranchActivity[],
  color: string,
) {
  const firstDataRow = 2;
  const lastDataRow = activity.length + 1;
  const categoryFormula = `'Por sucursal'!$A$${firstDataRow}:$A$${lastDataRow}`;
  const valueFormula = `'Por sucursal'!$${valueColumn}$${firstDataRow}:$${valueColumn}$${lastDataRow}`;
  return `<c:ser><c:idx val="${index}"/><c:order val="${index}"/><c:tx><c:strRef><c:f>'Por sucursal'!$${valueColumn}$1</c:f>${stringCache([label])}</c:strRef></c:tx><c:spPr><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr><c:cat><c:strRef><c:f>${categoryFormula}</c:f>${stringCache(activity.map((row) => row.branchName))}</c:strRef></c:cat><c:val><c:numRef><c:f>${valueFormula}</c:f>${numberCache(values)}</c:numRef></c:val></c:ser>`;
}

function chartSpace(title: string, chart: string, legendPosition = 'b') {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="${chartNamespace}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${relationshipNamespace}"><c:lang val="es-MX"/><c:roundedCorners val="0"/><c:chart>${chartTitle(title)}<c:plotArea><c:layout/>${chart}</c:plotArea><c:legend><c:legendPos val="${legendPosition}"/><c:layout/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:ln><a:solidFill><a:schemeClr val="tx1"/></a:solidFill></a:ln></c:spPr></c:chartSpace>`;
}

function activityByBranchChart(activity: BusinessBranchActivity[]) {
  const stamps = activity.map((row) => row.stampsThisMonth);
  const rewards = activity.map((row) => row.rewardsThisMonth);
  const chart = `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${chartSeries(0, 'Sellos del mes', 'B', stamps, activity, '0F766E')}${chartSeries(1, 'Canjes del mes', 'C', rewards, activity, 'F59E0B')}<c:gapWidth val="150"/><c:axId val="100"/><c:axId val="200"/></c:barChart><c:catAx><c:axId val="100"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="200"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/></c:catAx><c:valAx><c:axId val="200"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines/><c:numFmt formatCode="#,##0" sourceLinked="0"/><c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="100"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`;
  return chartSpace('Sellos y canjes por sucursal', chart);
}

function stampsByBranchChart(activity: BusinessBranchActivity[]) {
  const colors = ['0F766E', '38BDF8', 'F59E0B', '8B5CF6', 'EC4899', '84CC16'];
  const values = activity.map((row) => row.stampsThisMonth);
  const firstDataRow = 2;
  const lastDataRow = activity.length + 1;
  const chart = `<c:doughnutChart><c:varyColors val="1"/><c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:strRef><c:f>'Por sucursal'!$B$1</c:f>${stringCache(['Sellos del mes'])}</c:strRef></c:tx><c:cat><c:strRef><c:f>'Por sucursal'!$A$${firstDataRow}:$A$${lastDataRow}</c:f>${stringCache(activity.map((row) => row.branchName))}</c:strRef></c:cat><c:val><c:numRef><c:f>'Por sucursal'!$B$${firstDataRow}:$B$${lastDataRow}</c:f>${numberCache(values)}</c:numRef></c:val>${activity.map((_, index) =>
    `<c:dPt><c:idx val="${index}"/><c:spPr><a:solidFill><a:srgbClr val="${colors[index % colors.length]}"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr></c:dPt>`
  ).join('')}</c:ser><c:dLbls><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showLeaderLines val="1"/></c:dLbls><c:holeSize val="62"/><c:firstSliceAng val="270"/></c:doughnutChart>`;
  return chartSpace('Distribución de sellos', chart, 'r');
}

function chartAnchor(id: number, name: string, relationshipId: string, fromColumn: number, toColumn: number) {
  return `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${fromColumn}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>9</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${toColumn}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>27</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${id}" name="${name}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${chartNamespace}"><c:chart xmlns:c="${chartNamespace}" xmlns:r="${relationshipNamespace}" r:id="${relationshipId}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
}

async function addNativeCharts(buffer: ArrayBuffer, activity: BusinessBranchActivity[]) {
  const zip = await JSZip.loadAsync(new Uint8Array(buffer));
  const summaryPath = 'xl/worksheets/sheet1.xml';
  const summaryFile = zip.file(summaryPath);
  const contentTypesFile = zip.file('[Content_Types].xml');
  if (!summaryFile || !contentTypesFile) {
    throw new Error('No se pudo preparar el archivo de Excel.');
  }
  const summaryXml = await summaryFile.async('string');
  if (summaryXml.includes('<drawing')) {
    throw new Error('La hoja de resumen ya contiene un elemento gráfico.');
  }
  zip.file(summaryPath, summaryXml.replace(
    '</worksheet>',
    '<drawing r:id="rIdCharts"/></worksheet>',
  ));
  zip.file('xl/worksheets/_rels/sheet1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdCharts" Type="${relationshipNamespace}/drawing" Target="../drawings/drawing1.xml"/></Relationships>`,
  );
  zip.file('xl/drawings/drawing1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="${drawingNamespace}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${relationshipNamespace}">${chartAnchor(2, 'Actividad por sucursal', 'rId1', 0, 8)}${chartAnchor(3, 'Distribución de sellos', 'rId2', 8, 16)}</xdr:wsDr>`,
  );
  zip.file('xl/drawings/_rels/drawing1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relationshipNamespace}/chart" Target="../charts/chart1.xml"/><Relationship Id="rId2" Type="${relationshipNamespace}/chart" Target="../charts/chart2.xml"/></Relationships>`,
  );
  zip.file('xl/charts/chart1.xml', activityByBranchChart(activity));
  zip.file('xl/charts/chart2.xml', stampsByBranchChart(activity));

  const contentTypes = await contentTypesFile.async('string');
  zip.file('[Content_Types].xml', contentTypes.replace(
    '</Types>',
    '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/><Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/><Override PartName="/xl/charts/chart2.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/></Types>',
  ));
  return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
}

export async function createActivityReport(
  activity: BusinessBranchActivity[],
  reportDate = new Date(),
) {
  if (!activity.length) throw new Error('No hay actividad para exportar.');

  const month = new Intl.DateTimeFormat('es-MX', {
    month: 'long',
    year: 'numeric',
  }).format(reportDate);
  const totalStamps = activity.reduce((total, row) => total + row.stampsThisMonth, 0);
  const totalRewards = activity.reduce((total, row) => total + row.rewardsThisMonth, 0);
  const activeBranches = activity.filter(
    (row) => row.stampsThisMonth > 0 || row.rewardsThisMonth > 0
  ).length;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'PassCore';
  workbook.title = `Informe de actividad - ${month}`;
  workbook.subject = 'Métricas mensuales de fidelidad por sucursal';
  workbook.calcProperties.fullCalcOnLoad = true;

  const summary = workbook.addWorksheet('Resumen', {
    views: [{ state: 'frozen', ySplit: 4, zoomScale: 90 }],
  });
  summary.columns = [{ width: 34 }, { width: 24 }];
  summary.mergeCells('A1:B1');
  summary.getCell('A1').value = 'Informe mensual de actividad';
  summary.getCell('A1').font = {
    name: 'Aptos Display',
    size: 18,
    bold: true,
    color: { argb: 'FFFFFFFF' },
  };
  summary.getCell('A1').fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1F2937' },
  };
  summary.getRow(1).height = 36;
  summary.mergeCells('A2:B2');
  summary.getCell('A2').value = `Período: ${month}`;
  summary.getCell('A2').font = { italic: true, color: { argb: 'FF4B5563' } };
  summary.addRow([]);
  summary.addRow(['Métrica', 'Resultado']);
  summary.getRow(4).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  summary.getRow(4).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F766E' },
  };
  summary.addRows([
    ['Sellos registrados', { formula: `SUBTOTAL(109,'Por sucursal'!B2:B${activity.length + 1})`, result: totalStamps }],
    ['Recompensas canjeadas', { formula: `SUBTOTAL(109,'Por sucursal'!C2:C${activity.length + 1})`, result: totalRewards }],
    ['Sucursales con actividad', {
      formula: `COUNTIF('Por sucursal'!B2:B${activity.length + 1},">0")+COUNTIFS('Por sucursal'!B2:B${activity.length + 1},0,'Por sucursal'!C2:C${activity.length + 1},">0")`,
      result: activeBranches,
    }],
    ['Sucursales incluidas', {
      formula: `SUBTOTAL(103,'Por sucursal'!A2:A${activity.length + 1})`,
      result: activity.length,
    }],
  ]);
  for (let rowNumber = 5; rowNumber <= 8; rowNumber += 1) {
    summary.getCell(`B${rowNumber}`).numFmt = '#,##0';
    summary.getCell(`B${rowNumber}`).font = { bold: true, color: { argb: 'FF0F766E' } };
  }
  summary.mergeCells('A9:B9');
  summary.getCell('A9').value = 'Filtra la tabla por sucursal para actualizar los gráficos y subtotales.';
  summary.getCell('A9').font = { italic: true, size: 10, color: { argb: 'FF4B5563' } };

  const details = workbook.addWorksheet('Por sucursal', {
    views: [{ state: 'frozen', ySplit: 1, zoomScale: 90 }],
  });
  details.addTable({
    name: 'BranchActivity',
    ref: 'A1',
    headerRow: true,
    totalsRow: true,
    style: { theme: 'TableStyleMedium4', showRowStripes: true },
    columns: [
      { name: 'Sucursal', totalsRowLabel: 'Total' },
      { name: 'Sellos del mes', totalsRowFunction: 'sum' },
      { name: 'Canjes del mes', totalsRowFunction: 'sum' },
    ],
    rows: activity.map((row) => [
      row.branchName,
      row.stampsThisMonth,
      row.rewardsThisMonth,
    ]),
  });
  details.getColumn(1).width = 32;
  details.getColumn(2).width = 20;
  details.getColumn(3).width = 20;
  for (let rowNumber = 2; rowNumber <= activity.length + 2; rowNumber += 1) {
    details.getCell(`B${rowNumber}`).numFmt = '#,##0';
    details.getCell(`C${rowNumber}`).numFmt = '#,##0';
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return addNativeCharts(buffer, activity);
}
