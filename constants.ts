import { Employee, ShiftType } from './types';

export const INITIAL_EMPLOYEES: Employee[] = [
  { id: '1', name: 'PAIS', role: 'CMDT', initials: 'PA' },
  { id: '2', name: 'PISCO', role: 'SVISOR', initials: 'PI' },
  { id: '3', name: 'ELZO', role: 'SVISOR', initials: 'EL' },
  { id: '4', name: 'PINA', role: 'ESCRIT.', initials: 'PN' },
  { id: '5', name: 'SERRÃO', role: 'FISCALIZAÇÃO', initials: 'SE' },
  { id: '6', name: 'BORBINHA', role: 'FISCALIZAÇÃO', initials: 'BO' },
  { id: '7', name: 'RAMINHOS', role: 'FISCALIZAÇÃO', initials: 'RA' },
  { id: '8', name: 'TEIXEIRA', role: 'MOTOCICLOS', initials: 'TE' },
  { id: '9', name: 'SILVA', role: 'MOTOCICLOS', initials: 'SI' },
  { id: '10', name: 'BEJA', role: 'MOTOCICLOS', initials: 'BE' },
  { id: '11', name: 'TOMÁS', role: 'MOTOCICLOS', initials: 'TO' },
  { id: '12', name: 'DIAS', role: 'MOTOCICLOS', initials: 'DI' },
  { id: '13', name: 'LINO', role: 'MOTOCICLOS', initials: 'LI' },
  { id: '14', name: 'NABAIS', role: 'PARQUE 1', initials: 'NA' },
];

export const SHIFT_TYPES: ShiftType[] = [
  { id: 'folga', code: 'FOLGA', label: 'Folga Semanal', color: 'bg-yellow-300', textColor: 'text-black', isOffDay: true },
  
  // User's Requested Times (using original IDs where possible to preserve data)
  { id: '00-0815', code: '00:00-08:15', label: 'Noite', color: 'bg-white', textColor: 'text-slate-800', isOffDay: false },
  { id: '0745-1645', code: '07:45-16:45', label: 'Dia', color: 'bg-white', textColor: 'text-slate-800', isOffDay: false },
  { id: '0745-1630', code: '07:45-16:30', label: 'Dia', color: 'bg-white', textColor: 'text-slate-800', isOffDay: false },
  { id: '0745-1615', code: '07:45-16:15', label: 'Dia', color: 'bg-white', textColor: 'text-slate-800', isOffDay: false },
  { id: '0800-1600', code: '08:00-16:00', label: 'Dia', color: 'bg-white', textColor: 'text-slate-800', isOffDay: false },
  { id: '08-15', code: '08:00-15:00', label: 'Dia', color: 'bg-white', textColor: 'text-slate-800', isOffDay: false }, // Preserved ID
  { id: '09-1730', code: '09:00-17:30', label: 'Dia', color: 'bg-white', textColor: 'text-slate-800', isOffDay: false }, // Preserved ID
  { id: '09-17', code: '09:00-17:00', label: 'Dia', color: 'bg-white', textColor: 'text-slate-800', isOffDay: false }, // Preserved ID
  { id: '13-20', code: '13:00-20:00', label: 'Tarde', color: 'bg-white', textColor: 'text-slate-800', isOffDay: false }, // Preserved ID
  { id: '1545-00', code: '15:45-00:00', label: 'Tarde/Noite', color: 'bg-white', textColor: 'text-slate-800', isOffDay: false }, // Preserved ID
  { id: '16-00', code: '16:00-00:00', label: 'Tarde/Noite', color: 'bg-white', textColor: 'text-slate-800', isOffDay: false }, // Preserved ID

  // Restored Special Shifts
  { id: 'acidentes', code: 'ACIDENTES', label: 'Piquete Acidentes', color: 'bg-red-500', textColor: 'text-white', isOffDay: false },
  { id: 'radar', code: 'RADAR', label: 'Fiscalização Radar', color: 'bg-orange-400', textColor: 'text-black', isOffDay: false },
  { id: 'trib', code: 'TRIB', label: 'Tribunal', color: 'bg-purple-300', textColor: 'text-black', isOffDay: false },
  { id: 'exc', code: 'EXC', label: 'Excecional', color: 'bg-blue-400', textColor: 'text-white', isOffDay: false },
  { id: 'balancas', code: 'BALANÇAS', label: 'Pesagem', color: 'bg-amber-400', textColor: 'text-black', isOffDay: false },
  
  { id: 'folga_troca', code: 'FOLGA P/T', label: 'Folga por Troca', color: 'bg-gray-400', textColor: 'text-white', isOffDay: true },
];

export const DEFAULT_DILIGENCIA_TYPES: string[] = [
  'Apoio',
  'Formação',
  'Patrulha',
  'Piquete',
  'Reunião',
  'Transporte',
  'Tribunal',
];

export const CATEGORY_OPTIONS = [
  'Chefe Coordenador',
  'Chefe',
  'Agente Coordenador',
  'Agente Principal',
  'Agente'
] as const;

// Helper to determine or fallback employee rank category
export const getEmployeeCategory = (emp: { name?: string; role?: string; initials?: string; category?: string; id?: string }): string => {
  if (emp.category && emp.category.trim()) {
    return emp.category.trim();
  }
  const role = (emp.role || '').toUpperCase();
  const name = (emp.name || '').toUpperCase();
  const id = (emp.id || '');

  if (role.includes('CMDT') || role.includes('COMANDANTE') || name.includes('PAIS')) {
    return 'Chefe Coordenador';
  }
  if (role.includes('SVISOR') || role.includes('SUPERVISOR') || role.includes('CHEFE') || name.includes('PISCO') || name.includes('ELZO')) {
    return 'Chefe';
  }
  if (role.includes('COORDENADOR') || name.includes('MOREIRA')) {
    return 'Agente Coordenador';
  }
  if (role.includes('AGENTE NOVO') || (id.length > 5 && id.startsWith('20'))) {
    return 'Agente';
  }
  return 'Agente Principal';
};

export const APP_VERSION = '0.0.2';

export interface AppVersionEntry {
  version: string;
  date: string;
  title: string;
  isCurrent?: boolean;
  changes: {
    type: 'feature' | 'improvement' | 'fix';
    text: string;
  }[];
}

export const APP_CHANGELOG: AppVersionEntry[] = [
  {
    version: '0.0.2',
    date: '16/12/2026',
    title: 'Aniversários, Modo Pintar, Diligências e Sincronização em Tempo Real',
    isCurrent: true,
    changes: [
      {
        type: 'feature',
        text: 'Novo campo de data "Entrada Organismo:" (com contabilização em anos e meses) e visualização das datas dos colaboradores apenas ao editar.',
      },
      {
        type: 'feature',
        text: 'Campos "Na ET desde:" e "Efetivo desde:" na Gestão de Funcionários / Equipa, com contabilização automática em anos e meses.',
      },
      {
        type: 'improvement',
        text: 'Exportação da escala em Excel e PDF atualizada com coluna "Nome" e coluna seguinte com a respetiva "Matrícula".',
      },
      {
        type: 'improvement',
        text: 'Acesso ao Histórico de Alterações e às Versões e Atualizações centralizado diretamente na etiqueta da versão (v0.0.2), simplificando a barra superior.',
      },
      {
        type: 'feature',
        text: 'Campo de Data de Nascimento na Gestão de Funcionários / Equipa e alerta popup automático no dia de aniversário dos colaboradores ativos.',
      },
      {
        type: 'feature',
        text: 'Novo separador de Versões e Atualizações para consultar o histórico de novidades da aplicação.',
      },
      {
        type: 'feature',
        text: 'Edição direta de serviços já atribuídos na janela "Gerir Serviços do Dia" para alterar o turno ou adicionar/editar notas e diligências.',
      },
      {
        type: 'feature',
        text: 'Gestão completa de Tipos de Diligências pelos utilizadores (adicionar, renomear e eliminar com sincronização na nuvem).',
      },
      {
        type: 'feature',
        text: 'Modo Pintar (Atribuição Rápida) na grelha: paleta ordenada de turnos, ferramenta Borracha, preenchimento por clique e arrasto, pré-visualização e barra minimizável.',
      },
      {
        type: 'improvement',
        text: 'Sincronização instantânea em tempo real entre todas as sessões abertas, com fila local persistente para evitar perda de dados em rede instável.',
      },
      {
        type: 'improvement',
        text: 'Desativação de funcionários que saíram da empresa (ocultos da escala ativa mantendo todo o histórico anterior).',
      },
      {
        type: 'improvement',
        text: 'Campo "Categoria" na equipa e melhorias na Folha Diária (última alteração da célula, observações e tratamento de remunerado/PAO/FORM/TRIB/BALANÇAS).',
      },
      {
        type: 'fix',
        text: 'Correção da impressão/exportação PDF, total de efetivos no rodapé da última página e seleção múltipla nos filtros de funcionários e grupos.',
      },
    ],
  },
  {
    version: '0.0.1',
    date: 'Versão Inicial',
    title: 'Lançamento Base da Escala de Serviço',
    changes: [
      {
        type: 'feature',
        text: 'Gestão de equipa, tipos de turno, grelha mensal e personalizada, trocas/permutas entre operacionais, Folha Diária e exportação para Excel e PDF.',
      },
    ],
  },
];

export const isEmployeeBirthdayToday = (birthDate?: string, referenceDate: Date = new Date()): boolean => {
  if (!birthDate || typeof birthDate !== 'string') return false;
  const parts = birthDate.trim().split('-');
  if (parts.length !== 3) return false;
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!month || !day) return false;
  return referenceDate.getMonth() + 1 === month && referenceDate.getDate() === day;
};

export const getTurningAge = (birthDate?: string, referenceDate: Date = new Date()): number | null => {
  if (!birthDate || typeof birthDate !== 'string') return null;
  const parts = birthDate.trim().split('-');
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  if (!year || year < 1900 || year > referenceDate.getFullYear()) return null;
  return referenceDate.getFullYear() - year;
};

export const formatBirthDatePT = (birthDate?: string): string => {
  if (!birthDate || typeof birthDate !== 'string') return '';
  const parts = birthDate.trim().split('-');
  if (parts.length !== 3) return birthDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

export const getCompanyTenure = (
  activeSince?: string,
  inactiveDate?: string,
  isActive: boolean = true,
  referenceDate: Date = new Date()
): string | null => {
  if (!activeSince || typeof activeSince !== 'string') return null;
  const startParts = activeSince.trim().split('-').map(Number);
  if (startParts.length !== 3 || startParts.some((n) => Number.isNaN(n))) return null;

  const startDate = new Date(startParts[0], startParts[1] - 1, startParts[2]);
  if (Number.isNaN(startDate.getTime())) return null;

  let endDate = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  if (!isActive && inactiveDate) {
    const endParts = inactiveDate.trim().split('-').map(Number);
    if (endParts.length === 3 && !endParts.some((n) => Number.isNaN(n))) {
      const parsedEnd = new Date(endParts[0], endParts[1] - 1, endParts[2]);
      if (!Number.isNaN(parsedEnd.getTime())) {
        endDate = parsedEnd;
      }
    }
  }

  if (endDate < startDate) return null;

  let years = endDate.getFullYear() - startDate.getFullYear();
  let months = endDate.getMonth() - startDate.getMonth();
  let days = endDate.getDate() - startDate.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthLastDay = new Date(endDate.getFullYear(), endDate.getMonth(), 0).getDate();
    days += prevMonthLastDay;
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return `${years} ${years === 1 ? 'ano' : 'anos'} e ${months} ${months === 1 ? 'mês' : 'meses'}`;
};



