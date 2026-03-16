import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle } from 'docx';
import { saveAs } from 'file-saver';
import { format } from 'date-fns';

interface GroupDetails {
  code: string;
  bono: string;
  tasa: string;
  tasaDecl: string;
  deposito: string;
  picnics: string;
  alergias: string;
  phones: string;
  color?: string;
}

interface ContactDetails {
  name: string;
  phone: string;
  email: string;
  company: string;
  position: string;
  notes: string;
}

interface LogEntry {
  id: string;
  category: string;
  title: string;
  content: string;
  priority: 'low' | 'medium' | 'high';
  createdAt: any;
  createdBy: string;
  authorName: string;
  isResolved: boolean;
  showInDashboard: boolean;
  groupDetails?: GroupDetails;
  contactDetails?: ContactDetails;
}

export const exportToDoc = async (logs: LogEntry[]) => {
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            text: "LIBRO DE RECEPCIÓN - HOTEL CAMBRILS",
            heading: HeadingLevel.TITLE,
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Fecha de exportación: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`,
                italics: true,
              }),
            ],
            alignment: AlignmentType.RIGHT,
            spacing: { after: 800 },
          }),
          ...logs.flatMap((log) => {
            const dateStr = log.createdAt?.toDate 
              ? format(log.createdAt.toDate(), 'dd/MM/yyyy HH:mm') 
              : 'Fecha desconocida';

            const sections: (Paragraph | Table)[] = [
              new Paragraph({
                children: [
                  new TextRun({
                    text: log.title.toUpperCase(),
                    bold: true,
                    size: 28,
                    color: log.priority === 'high' ? "FF0000" : "000000",
                  }),
                ],
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 400, after: 100 },
              }),
              new Paragraph({
                children: [
                  new TextRun({ text: "Categoría: ", bold: true }),
                  new TextRun(log.category),
                  new TextRun({ text: " | Fecha: ", bold: true }),
                  new TextRun(dateStr),
                  new TextRun({ text: " | Autor: ", bold: true }),
                  new TextRun(log.authorName),
                  new TextRun({ text: " | Estado: ", bold: true }),
                  new TextRun(log.isResolved ? "RESUELTO" : "PENDIENTE"),
                ],
                spacing: { after: 200 },
              }),
            ];

            if (log.groupDetails) {
              sections.push(
                new Paragraph({
                  children: [
                    new TextRun({ text: "DETALLES DEL GRUPO", bold: true, size: 20 }),
                  ],
                  spacing: { before: 200, after: 100 },
                }),
                new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  rows: [
                    new TableRow({
                      children: [
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Código", bold: true })] })] }),
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Bono", bold: true })] })] }),
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Tasa", bold: true })] })] }),
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Alergias", bold: true })] })] }),
                      ],
                    }),
                    new TableRow({
                      children: [
                        new TableCell({ children: [new Paragraph(log.groupDetails.code || "---")] }),
                        new TableCell({ children: [new Paragraph(log.groupDetails.bono)] }),
                        new TableCell({ children: [new Paragraph(log.groupDetails.tasa)] }),
                        new TableCell({ children: [new Paragraph(log.groupDetails.alergias)] }),
                      ],
                    }),
                  ],
                }),
                new Paragraph({
                  children: [
                    new TextRun({ text: "Teléfonos Responsables: ", bold: true }),
                    new TextRun(log.groupDetails.phones || "---"),
                  ],
                  spacing: { before: 100, after: 200 },
                })
              );
            }

            if (log.contactDetails) {
              sections.push(
                new Paragraph({
                  children: [
                    new TextRun({ text: "INFORMACIÓN DE CONTACTO", bold: true, size: 20 }),
                  ],
                  spacing: { before: 200, after: 100 },
                }),
                new Paragraph({
                  children: [
                    new TextRun({ text: "Empresa: ", bold: true }),
                    new TextRun(log.contactDetails.company || "---"),
                    new TextRun({ text: " | Teléfono: ", bold: true }),
                    new TextRun(log.contactDetails.phone || "---"),
                    new TextRun({ text: " | Email: ", bold: true }),
                    new TextRun(log.contactDetails.email || "---"),
                  ],
                  spacing: { after: 200 },
                })
              );
            }

            sections.push(
              new Paragraph({
                children: [
                  new TextRun({ text: "CONTENIDO:", bold: true }),
                ],
                spacing: { before: 200 },
              }),
              new Paragraph({
                text: log.content,
                spacing: { after: 400 },
              }),
              new Paragraph({
                text: "________________________________________________________________________________",
                alignment: AlignmentType.CENTER,
                spacing: { after: 400 },
              })
            );

            return sections;
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `Libro_Recepcion_${format(new Date(), 'yyyy-MM-dd')}.docx`);
};
