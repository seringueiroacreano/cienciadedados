import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Search, Filter, Plus, Eye, Edit, FileText } from 'lucide-react';
import { Acao, StatusAcao, EixoCNJ, STATUS_LABELS, EIXO_LABELS } from '@/types/cnj';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface AcoesTableProps {
  acoes: Acao[];
}

const statusStyles: Record<StatusAcao, string> = {
  planejada: 'bg-muted text-muted-foreground',
  em_execucao: 'bg-status-info/10 text-status-info border-status-info/30',
  concluida: 'bg-status-success/10 text-status-success border-status-success/30',
  atrasada: 'bg-status-danger/10 text-status-danger border-status-danger/30',
};

const eixoStyles: Record<EixoCNJ, string> = {
  governanca: 'bg-eixo-governanca/10 text-eixo-governanca border-eixo-governanca/30',
  produtividade: 'bg-eixo-produtividade/10 text-eixo-produtividade border-eixo-produtividade/30',
  transparencia: 'bg-eixo-transparencia/10 text-eixo-transparencia border-eixo-transparencia/30',
  tecnologia: 'bg-eixo-tecnologia/10 text-eixo-tecnologia border-eixo-tecnologia/30',
};

export function AcoesTable({ acoes }: AcoesTableProps) {
  const [search, setSearch] = useState('');
  const [filterEixo, setFilterEixo] = useState<string>('todos');
  const [filterStatus, setFilterStatus] = useState<string>('todos');

  const filteredAcoes = acoes.filter((acao) => {
    const matchesSearch = acao.descricao.toLowerCase().includes(search.toLowerCase()) ||
      acao.unidade_responsavel.toLowerCase().includes(search.toLowerCase()) ||
      acao.responsavel.toLowerCase().includes(search.toLowerCase());
    const matchesEixo = filterEixo === 'todos' || acao.eixo === filterEixo;
    const matchesStatus = filterStatus === 'todos' || acao.status === filterStatus;
    return matchesSearch && matchesEixo && matchesStatus;
  });

  const formatDate = (dateStr: string) => {
    return format(new Date(dateStr), 'dd/MM/yyyy', { locale: ptBR });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-card rounded-xl border border-border shadow-card"
    >
      {/* Filters */}
      <div className="p-6 border-b border-border">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar ações..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex gap-3">
            <Select value={filterEixo} onValueChange={setFilterEixo}>
              <SelectTrigger className="w-48">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue placeholder="Eixo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os Eixos</SelectItem>
                {Object.entries(EIXO_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os Status</SelectItem>
                {Object.entries(STATUS_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button className="gap-2">
              <Plus className="w-4 h-4" />
              Nova Ação
            </Button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-28">Eixo</TableHead>
              <TableHead className="min-w-[300px]">Descrição</TableHead>
              <TableHead>Unidade</TableHead>
              <TableHead>Responsável</TableHead>
              <TableHead className="text-center">Prazo</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-center w-32">Execução</TableHead>
              <TableHead className="text-center">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAcoes.map((acao, index) => (
              <motion.tr
                key={acao.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, delay: index * 0.05 }}
                className="hover:bg-muted/30 transition-colors"
              >
                <TableCell>
                  <Badge variant="outline" className={cn('text-xs', eixoStyles[acao.eixo])}>
                    {EIXO_LABELS[acao.eixo]}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div>
                    <p className="font-medium text-foreground">{acao.descricao}</p>
                    {acao.criterio && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {acao.criterio}
                        {acao.subcriterio && ` • ${acao.subcriterio}`}
                      </p>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-sm">{acao.unidade_responsavel}</TableCell>
                <TableCell className="text-sm">{acao.responsavel}</TableCell>
                <TableCell className="text-center text-sm">
                  <div>
                    <p>{formatDate(acao.prazo_final)}</p>
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant="outline" className={cn('text-xs', statusStyles[acao.status])}>
                    {STATUS_LABELS[acao.status]}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Progress value={acao.percentual_execucao} className="h-2 flex-1" />
                    <span className="text-xs font-medium w-10 text-right">
                      {acao.percentual_execucao}%
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <Eye className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <FileText className="w-4 h-4" />
                    </Button>
                  </div>
                </TableCell>
              </motion.tr>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-border flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Exibindo {filteredAcoes.length} de {acoes.length} ações
        </p>
      </div>
    </motion.div>
  );
}
