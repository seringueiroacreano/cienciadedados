/**
 * Armazenamento de arquivos no Google Drive (substitui os "buckets" do sistema original).
 * Estrutura: <Pasta raiz do sistema>/<bucket>/<edição>/arquivo
 * O mapeamento caminho lógico → arquivo do Drive fica na aba interna "_arquivos".
 */

var Armazenamento = (function () {
  var BUCKETS = ['evidencias', 'cnj-attachments'];

  function pastaRaiz() {
    var id = PropertiesService.getScriptProperties().getProperty('ROOT_FOLDER_ID');
    if (!id) throw erroApp_('Pasta de arquivos não configurada. Execute instalarSistema().');
    return DriveApp.getFolderById(id);
  }

  function subpasta(pai, nome) {
    var it = pai.getFoldersByName(nome);
    return it.hasNext() ? it.next() : pai.createFolder(nome);
  }

  function validarBucket(bucket) {
    if (BUCKETS.indexOf(bucket) < 0) throw erroApp_('Repositório de arquivos inválido: ' + bucket);
  }

  function registro(bucket, path) {
    return Db.um('_arquivos', [{ op: 'eq', col: 'bucket', value: bucket }, { op: 'eq', col: 'path', value: path }]);
  }

  function compartilharNoDominio(arquivo) {
    try {
      arquivo.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
      return true;
    } catch (e) {
      return false; // política do Workspace pode impedir; usa permissão individual sob demanda
    }
  }

  function enviar(p, ctx) {
    validarBucket(p.bucket);
    if (ctx.edicaoEncerrada && !ctx.isAdmin) throw erroApp_('A edição ' + ctx.edicao + ' está encerrada. Envio de arquivos bloqueado.');
    var bytes = Utilities.base64Decode(p.base64 || '');
    if (bytes.length > TAMANHO_MAX_ARQUIVO) throw erroApp_('Arquivo excede o limite de 10 MB.');
    var path = String(p.path || '').replace(/^\/+/, '');
    if (!path) throw erroApp_('Caminho do arquivo não informado.');

    var existente = registro(p.bucket, path);
    if (existente && !p.upsert) throw erroApp_('Já existe um arquivo com esse nome.');
    if (existente && !ctx.isAdmin && existente.created_by !== ctx.email) throw erroApp_('Somente o administrador pode substituir arquivos enviados por outra pessoa.');

    var nome = p.name || path.split('/').pop();
    var blob = Utilities.newBlob(bytes, p.mimeType || 'application/octet-stream', nome);
    var pasta = subpasta(subpasta(pastaRaiz(), p.bucket), ctx.edicao);
    var arquivo = pasta.createFile(blob);
    arquivo.setDescription('Enviado por ' + ctx.email + ' em ' + Db.agoraISO() + ' · caminho: ' + path);
    compartilharNoDominio(arquivo);

    if (existente) {
      try { DriveApp.getFileById(existente.file_id).setTrashed(true); } catch (e) { /* já removido */ }
      Db.atualizar('_arquivos', [existente], { file_id: arquivo.getId(), nome: nome, mime: blob.getContentType(), tamanho: bytes.length });
    } else {
      Db.inserir('_arquivos', [{
        bucket: p.bucket, path: path, file_id: arquivo.getId(), nome: nome, mime: blob.getContentType(),
        tamanho: bytes.length, edicao: ctx.edicao, created_by: ctx.email
      }], {});
    }
    registrarAuditoria_(ctx.usuario, 'upload', p.bucket, [path], nome + ' (' + bytes.length + ' bytes)', ctx.edicao);
    return { path: path, id: arquivo.getId() };
  }

  function remover(p, ctx) {
    validarBucket(p.bucket);
    var removidos = [];
    (p.paths || []).forEach(function (path) {
      var reg = registro(p.bucket, path);
      if (!reg) return;
      var podeRemover = ctx.isAdmin || (p.bucket !== 'evidencias' && reg.created_by === ctx.email);
      if (!podeRemover) throw erroApp_('A exclusão de arquivos é restrita ao administrador.');
      try { DriveApp.getFileById(reg.file_id).setTrashed(true); } catch (e) { /* já removido */ }
      Db.excluir('_arquivos', [reg]);
      removidos.push({ name: path });
    });
    if (removidos.length) registrarAuditoria_(ctx.usuario, 'remocao_arquivo', p.bucket, removidos.map(function (r) { return r.name; }), '', ctx.edicao);
    return removidos;
  }

  function url(p, ctx) {
    validarBucket(p.bucket);
    var path = String(p.path || '');
    if (/^https?:\/\//i.test(path)) return { url: path, signedUrl: path };
    var reg = registro(p.bucket, path);
    if (!reg) throw erroApp_('Arquivo não encontrado no repositório: ' + path);
    var arquivo = DriveApp.getFileById(reg.file_id);
    if (arquivo.getSharingAccess() !== DriveApp.Access.DOMAIN_WITH_LINK && arquivo.getSharingAccess() !== DriveApp.Access.DOMAIN) {
      try { arquivo.addViewer(ctx.email); } catch (e) { /* o dono já tem acesso */ }
    }
    var link = arquivo.getUrl();
    return { url: link, signedUrl: link };
  }

  function baixar(p, ctx) {
    validarBucket(p.bucket);
    var reg = registro(p.bucket, String(p.path || ''));
    if (!reg) throw erroApp_('Arquivo não encontrado.');
    var blob = DriveApp.getFileById(reg.file_id).getBlob();
    return { base64: Utilities.base64Encode(blob.getBytes()), mimeType: blob.getContentType(), name: reg.nome };
  }

  return { enviar: enviar, remover: remover, url: url, baixar: baixar, BUCKETS: BUCKETS, pastaRaiz: pastaRaiz };
})();
