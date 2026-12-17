import { Node, mergeAttributes } from '@tiptap/core';
import { AiEditor } from 'aieditor';
import 'aieditor/style.css';

/**
 * 公众号素材原子块扩展
 *
 * 公众号素材是「任意内联样式 HTML」（<section> + style + flex + SVG 动画），
 * 而 AiEditor 底层 Tiptap 有严格 schema，直接 insertContent(HTML) 会清洗掉样式。
 * 这里把整段素材原始 HTML 存进一个原子节点的属性里：
 *   - 编辑区：NodeView 渲染素材内容，点击后进入「就地编辑」可直接改字
 *   - 导出：把占位节点还原成原始 HTML（样式 100% 保真）
 *   - 草稿：以 Tiptap JSON 保存，重载时精确恢复原子节点
 *
 * 「就地编辑」说明：ProseMirror 的原子节点默认不可编辑、焦点进不去内部。
 * 所以点击素材块时先把整个编辑器切到只读（setEditable(false)），
 * 再把该块交还给浏览器原生 contenteditable；退出编辑时把 DOM 写回节点
 * 属性并恢复可编辑。这样素材块内部可以像普通富文本一样改字，
 * 同时内部 section/style 结构不经过 ProseMirror schema，样式不会丢。
 */

/** 占位节点的选择器：Tiptap 序列化后形如 <div data-wechat-block="1" data-html="..."> */
const BLOCK_SELECTOR = 'div[data-wechat-block]';

export const WechatBlock = Node.create({
  name: 'wechatBlock',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      html: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-html') || '',
        renderHTML: (attributes) => ({ 'data-html': attributes.html })
      }
    };
  },

  parseHTML() {
    return [{ tag: BLOCK_SELECTOR }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-wechat-block': '1' })];
  },

  addNodeView() {
    return ({ node, getPos, editor }) => {
      const wrap = document.createElement('div');
      wrap.className = 'wechat-material-block';
      wrap.innerHTML = node.attrs.html || '';

      let currentHtml = node.attrs.html || '';
      let editing = false;

      // 把当前 DOM 的内容写回节点属性（不重建 DOM，不打断光标）
      const syncBack = () => {
        const nextHtml = wrap.innerHTML;
        if (nextHtml === currentHtml) return;
        currentHtml = nextHtml;
        const pos = getPos();
        if (typeof pos !== 'number') return;
        editor.view.dispatch(
          editor.state.tr.setNodeAttribute(pos, 'html', nextHtml)
        );
      };

      const onInput = () => {
        if (editing) syncBack();
      };

      // 进入就地编辑：ProseMirror 的原子节点默认不允许焦点进入内部，
      // 所以先把编辑器临时切到只读，把这块交还给浏览器原生 contenteditable。
      // 注意：NodeView 回调里的 editor 是 Tiptap Editor，isEditable 是布尔属性。
      const enterEdit = () => {
        if (editing || !editor.isEditable) return;
        editing = true;
        wrap.classList.add('is-editing');
        wrap.contentEditable = 'true';
        editor.setEditable(false);
        wrap.focus();
        // 把光标放到块内第一处文字，用户可以直接打字
        const sel = window.getSelection();
        if (sel && sel.rangeCount === 0) {
          const range = document.createRange();
          range.selectNodeContents(wrap);
          range.collapse(true);
          sel.addRange(range);
        }
      };

      const exitEdit = () => {
        if (!editing) return;
        editing = false;
        wrap.classList.remove('is-editing');
        wrap.contentEditable = 'false';
        syncBack();
        editor.setEditable(true);
      };

      const onPointerDown = (event) => {
        if (editing) return;
        // 阻止 ProseMirror 把这次点击当成"选中整个原子节点"
        event.preventDefault();
        event.stopPropagation();
        enterEdit();
      };

      const onKeyDown = (event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          exitEdit();
        }
      };

      const onFocusOut = () => {
        // 失焦到素材块外部才退出编辑
        if (editing) window.setTimeout(() => {
          if (editing && !wrap.contains(document.activeElement)) exitEdit();
        }, 0);
      };

      wrap.contentEditable = 'false';
      wrap.addEventListener('input', onInput);
      wrap.addEventListener('pointerdown', onPointerDown, true);
      wrap.addEventListener('keydown', onKeyDown);
      wrap.addEventListener('blur', onFocusOut, true);

      // 点击块外任意处也退出编辑
      const onDocPointerDown = (event) => {
        if (!editing) return;
        if (!wrap.contains(event.target)) exitEdit();
      };
      document.addEventListener('pointerdown', onDocPointerDown, true);

      return {
        dom: wrap,
        // 阻止 ProseMirror 重写这个节点，避免覆盖用户正在编辑的内容
        update: (nextNode) => {
          if (nextNode.type.name !== 'wechatBlock') return false;
          const nextHtml = nextNode.attrs.html || '';
          if (!editing && nextHtml !== currentHtml) {
            currentHtml = nextHtml;
            wrap.innerHTML = nextHtml;
          }
          return true;
        },
        // 块内 DOM 由浏览器 contenteditable 自己管，不让 ProseMirror 解析
        // （否则会把内部 section/style 结构拆掉）
        ignoreMutation: () => true,
        selectNode: () => wrap.classList.add('is-selected'),
        deselectNode: () => wrap.classList.remove('is-selected'),
        destroy: () => {
          wrap.removeEventListener('input', onInput);
          wrap.removeEventListener('pointerdown', onPointerDown, true);
          wrap.removeEventListener('keydown', onKeyDown);
          wrap.removeEventListener('blur', onFocusOut, true);
          document.removeEventListener('pointerdown', onDocPointerDown, true);
          if (editing) editor.setEditable(true);
        }
      };
    };
  }
});

/**
 * 创建挂载了素材扩展的 AiEditor 实例。
 * @param {object} options
 * @param {HTMLElement} options.element 编辑器容器
 * @param {string|object} [options.content] 初始内容（HTML 字符串或 Tiptap JSON）
 * @param {Function} [options.onUpdate] 内容变化回调
 * @param {object} [options.aiService] AiServiceConfig，配置后启用 AI 写作/对话
 */
export function createWechatEditor({ element, content, onUpdate, aiService }) {
  return new AiEditor({
    element,
    content: content ?? '<p></p>',
    extensions: [WechatBlock],
    onUpdate,
    ...(aiService ? { ai: aiService } : {})
  });
}

/** 编辑器内部 HTML（含占位符），仅用于草稿存储，不要直接展示给用户 */
export function getInnerHtml(editor) {
  return editor?.getHTML?.() || '';
}

/** 草稿快照：JSON 用于精确恢复，其余字段便于兼容与排查 */
export function getDraftSnapshot(editor) {
  return {
    format: 'aieditor-wechat-block',
    json: editor?.getJSON?.() || null,
    innerHtml: editor?.getHTML?.() || '',
    wechatHtml: htmlForWechat(editor)
  };
}

/**
 * 导出可直接粘贴到公众号编辑器的 HTML：
 * 把占位节点还原成素材原始 HTML，并清掉 AiEditor 自动追加的空段落。
 */
export function htmlForWechat(editor) {
  const html = typeof editor?.getHTML === 'function' ? editor.getHTML() : '';
  if (!html) return '';

  const container = document.createElement('div');
  container.innerHTML = html;

  // AiEditor 的 emoji 扩展会把 ✔、© 等符号改写成 <span data-type="emoji">，
  // 公众号编辑器不认这种标记，导出时还原为原始字符。
  container.querySelectorAll('span[data-type="emoji"]').forEach((span) => {
    span.replaceWith(document.createTextNode(span.textContent || ''));
  });

  container.querySelectorAll(BLOCK_SELECTOR).forEach((block) => {
    const holder = document.createElement('div');
    holder.innerHTML = block.getAttribute('data-html') || '';
    block.replaceWith(...holder.childNodes);
  });

  return container.innerHTML
    .replace(/<p\b[^>]*\bdata-id="[^"]*"[^>]*>\s*<\/p>/g, '')
    .replace(/\s+data-id="[^"]*"/g, '');
}

/** 纯文本（用于字数统计） */
export function getPlainText(editor) {
  const container = document.createElement('div');
  container.innerHTML = htmlForWechat(editor);
  return container.textContent || '';
}

/**
 * 插入一个素材原子块到当前光标处（没有光标位置时退回文档末尾）。
 * 注意：必须与其它插入操作分开 chain().run()，
 * 把文本插入和节点插入塞进同一条 chain 会因 AiEditor 异步状态同步而丢失节点。
 */
export function insertMaterialBlock(editor, rawHtml) {
  if (!editor?.editor) return false;
  editor.editor
    .chain()
    .focus()
    .insertContent({ type: 'wechatBlock', attrs: { html: rawHtml || '' } })
    .run();
  return true;
}

/**
 * 插入普通文本/符号到当前光标处（没有光标位置时退回文档末尾）。
 * 用 Tiptap 文本节点插入而非 HTML 字符串，避免 AiEditor 的 emoji 扩展
 * 把 ✔、© 等符号自动改写成带 data-name/data-type 的 span。
 */
export function insertInlineText(editor, text) {
  if (!editor?.editor) return false;
  editor.editor
    .chain()
    .focus()
    .insertContent([{ type: 'text', text }])
    .run();
  return true;
}

const IMAGE_FILE_EXTENSION = /\.(?:png|jpe?g|gif|webp|bmp|svg|avif|ico)$/i;

/** 判断是否为浏览器可直接显示的图片文件（部分系统读取 type 为空时回退到扩展名） */
function isImageFile(file) {
  if (!file) return false;
  if (file.type) return file.type.startsWith('image/');
  return IMAGE_FILE_EXTENSION.test(file.name || '');
}

/** 读取本地图片为 Data URL，用于内嵌到正文 */
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result.startsWith('data:image/')) resolve(result);
      else reject(new Error('不是有效的图片文件'));
    };
    reader.onerror = () => reject(reader.error || new Error('读取图片失败'));
    reader.readAsDataURL(file);
  });
}

/**
 * 把本地图片插入到当前光标处（单张读取失败不影响其余图片）。
 * 图片以 Data URL 内嵌为 AiEditor 内置图片节点，导出、预览、复制正文都会保留。
 * @returns {Promise<{inserted:number, skipped:number, failed:number}>}
 */
export async function insertLocalImages(editor, files) {
  const list = Array.from(files || []);
  if (!list.length || !editor?.editor) return { inserted: 0, skipped: 0, failed: 0 };

  const outcomes = await Promise.all(list.map(async (file) => {
    if (!isImageFile(file)) return { status: 'skipped' };
    try {
      const src = await readFileAsDataUrl(file);
      return {
        status: 'ok',
        node: {
          type: 'image',
          attrs: { src, alt: (file.name || '').replace(/\.[^.]+$/, '') }
        }
      };
    } catch {
      return { status: 'failed' };
    }
  }));

  const nodes = outcomes.filter((item) => item.status === 'ok').map((item) => item.node);
  const skipped = outcomes.filter((item) => item.status === 'skipped').length;
  const failed = outcomes.filter((item) => item.status === 'failed').length;
  if (!nodes.length) return { inserted: 0, skipped, failed };

  // 与素材块一样单独 chain().run()，并保留插入前的光标位置
  editor.editor
    .chain()
    .focus()
    .insertContent(nodes)
    .run();
  return { inserted: nodes.length, skipped, failed };
}

/** 清空正文 */
export function clearEditor(editor) {
  editor?.clear?.();
}
