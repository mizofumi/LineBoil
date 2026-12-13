/**
 * LINE BOIL STUDIO — 4-Language Dictionary (JA / EN / ZH / KO)
 * Clean, concise terminology tailored for production creative workflows.
 */

export const SUPPORTED_LANGS = ['ja', 'en', 'zh', 'ko'];

export const I18N = {
  ja: {
    pageTitle: 'LINE BOIL STUDIO｜AI不使用・手描き線揺れジェネレーター',
    dropTitle: 'ここに画像をドロップして読み込み',
    dropSub: 'PNG（透過対応）・JPG・WebP・SVG ／ 外部サーバーへの送信は一切ありません',

    badgeNoAi: 'AI不使用・ローカル処理',
    badgeNoAiTitle: '生成AI不使用・画像は外部に送信されずブラウザ内だけで数式処理されます',
    brandSub: '手描きアニメ風ラインボイル生成ツール',

    sampleLabel: 'サンプル',
    sampleChina: 'チャイナ',
    sampleMidori: 'みどり',
    uploadBtn: '画像を開く',
    panelComp: 'コンポジション',
    panelInspector: 'エフェクトコントロール',

    maxSizeLabel: '出力長辺',
    size512: '512px（スタンプ軽量）',
    size800: '800px（標準・快適）',
    size1200: '1200px（高精細MV）',
    size1600: '1600px（大判）',
    sizeOrig: '原寸のまま',

    playBtnPlay: '▶ 再生',
    playBtnPause: '⏸ 停止',
    playBtnTitle: '再生 / 一時停止 (Space)',
    celOriginal: 'ORIGINAL',
    celTabTitle: '{n}コマ目を表示',

    onionSkinBtn: 'オニオンスキン',
    onionSkinTitle: '前後のコマを赤・青の透かしで重ねます',
    compareOrigBtn: '原画比較（長押し）',
    compareOrigTitle: '押している間、揺れる前の原画を表示します',
    protectBrushBtn: '保護ブラシ',
    protectBrushTitle: '目や文字など、揺らしたくない場所を塗って固定します',

    brushBadge: '保護マスク編集中（青く塗った領域は固定されます）',
    brushPaint: '塗る（固定）',
    brushErase: '消しゴム',
    brushSizeLabel: '太さ',
    clearMaskBtn: 'マスク消去',

    exportHeading: 'レンダーキュー / 書き出し',
    exportSub: 'ブラウザ内ローカルエンコード',
    videoSecLabel: '動画ループ',
    secUnit: '{n}秒',

    expGifTitle: 'アニメGIF',
    expGifDesc: '透過対応・X / Discord',
    expApngTitle: '透過APNG',
    expApngDesc: '32bitフルカラー透過',
    expVideoTitle: 'ループ動画',
    expVideoDesc: 'X / TikTok / リール用',
    expZipTitle: '連番透過PNG (ZIP)',
    expZipDesc: 'AE / CapCut / クリスタ用',
    expSheetTitle: 'スプライトシート',
    expSheetDesc: 'ゲーム・Web実装用',

    shareFileBtn: '写真アプリに保存 / 共有',
    directDownloadBtn: 'ファイルとして保存',
    closeBtn: '閉じる',

    sec1Title: 'プリセット',
    rerollSeedPrefix: 'シード再生成',
    rerollSeedTitle: '揺れの乱数パターンを新しく振り直します',

    sec2Title: '作画モード・タイミング',
    modeEdgeTitle: '輪郭優先',
    modeEdgeDesc: '線のみ揺らす（顔崩れ防止）',
    modeStdTitle: '全体揺れ',
    modeStdDesc: 'スタンプ・ロゴ向け',
    modeCelTitle: '手描き色ズレ',
    modeCelDesc: '線と塗りを個別に揺らす',
    modeSketchTitle: '線画抽出',
    modeSketchDesc: '原画スケッチ風に変換',

    frameCountLabel: 'ループ枚数',
    frameCountUnit: '{n}枚',
    fpsLabel: 'フレームレート',

    sec3Title: '線揺れパラメータ',
    resetParamsBtn: '初期値に戻す',
    boilAmountLabel: '線の揺れ幅（トレス揺れ）',
    boilScaleLabel: 'うねり周期（小＝細かく波打つ）',
    roughAmountLabel: 'ペン先のざらつき',
    strokePulseLabel: '線幅のゆらぎ（筆圧ムラ）',
    paperJitterLabel: '用紙位置の微細ズレ',
    edgeFocusLabel: '輪郭への集中度（塗り保護）',
    celOffsetLabel: '塗りの色ズレ幅',
    inkColorLabel: 'インク色',
    sketchThresholdLabel: '線画の検出感度',
    sketchWashLabel: '元色の残存量',

    sec4Title: '背景・用紙',
    bgTrans: '透過',
    bgPaper: 'クリーム',
    bgWhite: '白',
    bgCustom: '色指定',
    hintPaste: 'クリップボードの画像を <kbd>⌘V</kbd> / <kbd>Ctrl+V</kbd> で直接貼り付け可能',

    presets: {
      'indie-mv': { name: '王道インディーMV', desc: '輪郭中心の標準3枚ループ' },
      'yuru-stamp': { name: 'スタンプ向け強め', desc: 'キャラクター・絵文字用の大きめ揺れ' },
      'fine-pen': { name: '繊細ペン画・立ち絵', desc: '顔崩れを抑えた控えめな線揺れ' },
      'retro-cel': { name: 'レトロ色ズレ作画', desc: '線と塗りが独立して揺れるセル風' },
      'genga-sketch': { name: '原画スケッチ抽出', desc: '写真・イラストを線画スケッチ化' },
      'emo-rock': { name: '強め・荒々しい線', desc: '強調カット用の激しいインク揺れ' },
    },

    msgPasted: 'クリップボードから画像を読み込みました',
    msgEncodingGif: 'アニメGIFを作成中…',
    msgEncodingApng: '透過APNGを作成中…',
    msgEncodingVideo: 'ループ動画（{sec}秒）をエンコード中… {pct}%',
    msgEncodingZip: '連番透過PNG (ZIP) を作成中…',
    msgEncodingSheet: 'スプライトシートPNGを作成中…',
    msgError: 'エラー: {err}',
    msgShareError: '共有シートを開けませんでした: {err}',

    labelGif: 'アニメGIF',
    labelApng: '透過APNG',
    labelVideo: 'ループ動画（{ext}）',
    labelZip: '連番透過PNG（{n}枚・ZIP）',
    labelSheet: 'スプライトシートPNG',

    resultDoneTitle: '{label} を生成しました（{kb} KB）',
    resultHintMobileShare: '「写真アプリに保存 / 共有」からカメラロールに保存できます（プレビュー長押し保存も可）。',
    resultHintMobileFallback: '左のプレビュー長押し、または「ファイルとして保存」で保存してください。',
    resultHintDesktop: 'ダウンロードを開始しました（{fname}）。再保存する場合は下のボタンを使用してください。',
  },

  en: {
    pageTitle: 'LINE BOIL STUDIO | AI-Free Hand-Drawn Line Boil Generator',
    dropTitle: 'Drop image to load',
    dropSub: 'PNG (transparent), JPG, WebP, SVG · 100% local browser processing',

    badgeNoAi: 'No AI · Local',
    badgeNoAiTitle: 'Zero AI & zero server upload — processed 100% locally in your browser',
    brandSub: 'Hand-drawn anime line boil generator',

    sampleLabel: 'Samples',
    sampleChina: 'China Girl',
    sampleMidori: 'Midori',
    uploadBtn: 'Open Image',
    panelComp: 'Composition',
    panelInspector: 'Effect Controls',

    maxSizeLabel: 'Max Edge',
    size512: '512px (Sticker)',
    size800: '800px (Standard)',
    size1200: '1200px (HD MV)',
    size1600: '1600px (Large)',
    sizeOrig: 'Original Size',

    playBtnPlay: '▶ Play',
    playBtnPause: '⏸ Pause',
    playBtnTitle: 'Play / Pause (Space)',
    celOriginal: 'ORIGINAL',
    celTabTitle: 'View Cel {n}',

    onionSkinBtn: 'Onion Skin',
    onionSkinTitle: 'Overlay previous/next cels in red & blue tint',
    compareOrigBtn: 'Compare Original',
    compareOrigTitle: 'Hold down to compare with the original image',
    protectBrushBtn: 'Lock Brush',
    protectBrushTitle: 'Paint over eyes or text to lock them from boiling',

    brushBadge: 'Editing Lock Mask (Blue areas remain fixed)',
    brushPaint: 'Paint (Lock)',
    brushErase: 'Eraser',
    brushSizeLabel: 'Size',
    clearMaskBtn: 'Clear Mask',

    exportHeading: 'Render Queue / Export',
    exportSub: 'Local in-browser encoding',
    videoSecLabel: 'Video Loop',
    secUnit: '{n}s',

    expGifTitle: 'Animated GIF',
    expGifDesc: 'Transparent · X / Discord',
    expApngTitle: 'Lossless APNG',
    expApngDesc: '32-bit full-alpha edges',
    expVideoTitle: 'Loop Video',
    expVideoDesc: 'MP4 / WebM for social',
    expZipTitle: 'PNG Sequence (ZIP)',
    expZipDesc: 'For AE / CapCut / CSP',
    expSheetTitle: 'Sprite Sheet',
    expSheetDesc: 'For games & web',

    shareFileBtn: 'Save to Photos / Share',
    directDownloadBtn: 'Download File',
    closeBtn: 'Close',

    sec1Title: 'Presets',
    rerollSeedPrefix: 'Reroll Seed',
    rerollSeedTitle: 'Generate a new random wobble pattern',

    sec2Title: 'Mode & Timing',
    modeEdgeTitle: 'Outline Focus',
    modeEdgeDesc: 'Boil strokes only',
    modeStdTitle: 'Full Wobble',
    modeStdDesc: 'Stickers & lettering',
    modeCelTitle: 'Cel Offset',
    modeCelDesc: 'Separate line & fill boil',
    modeSketchTitle: 'Sketch Extract',
    modeSketchDesc: 'Convert to pencil lines',

    frameCountLabel: 'Loop Cels',
    frameCountUnit: '{n} cels',
    fpsLabel: 'Frame Rate',

    sec3Title: 'Boil Parameters',
    resetParamsBtn: 'Reset Defaults',
    boilAmountLabel: 'Wobble Amplitude',
    boilScaleLabel: 'Wave Scale (Lower = tighter)',
    roughAmountLabel: 'Pen-Nib Grain',
    strokePulseLabel: 'Line Weight Pulse',
    paperJitterLabel: 'Paper Register Jitter',
    edgeFocusLabel: 'Outline Concentration',
    celOffsetLabel: 'Fill Misregistration',
    inkColorLabel: 'Ink Color',
    sketchThresholdLabel: 'Line Sensitivity',
    sketchWashLabel: 'Original Color Wash',

    sec4Title: 'Background',
    bgTrans: 'Transparent',
    bgPaper: 'Cream',
    bgWhite: 'White',
    bgCustom: 'Custom',
    hintPaste: 'Paste from clipboard with <kbd>⌘V</kbd> / <kbd>Ctrl+V</kbd>',

    presets: {
      'indie-mv': { name: 'Indie MV Classic', desc: 'Standard 3-cel outline boil' },
      'yuru-stamp': { name: 'Bouncy Sticker', desc: 'Wide wobble for chibi & emotes' },
      'fine-pen': { name: 'Delicate Ink Art', desc: 'Subtle boil protecting faces' },
      'retro-cel': { name: 'Retro Cel Offset', desc: 'Separate line & fill shift' },
      'genga-sketch': { name: 'Genga Sketch', desc: 'Extract animated pencil lines' },
      'emo-rock': { name: 'Intense Chorus', desc: 'High-energy expressive boil' },
    },

    msgPasted: 'Loaded image from clipboard',
    msgEncodingGif: 'Encoding Animated GIF…',
    msgEncodingApng: 'Encoding Lossless APNG…',
    msgEncodingVideo: 'Encoding loop video ({sec}s)… {pct}%',
    msgEncodingZip: 'Packing PNG sequence (ZIP)…',
    msgEncodingSheet: 'Generating Sprite Sheet PNG…',
    msgError: 'Error: {err}',
    msgShareError: 'Could not open share sheet: {err}',

    labelGif: 'Animated GIF',
    labelApng: 'Lossless APNG',
    labelVideo: 'Loop Video ({ext})',
    labelZip: 'PNG Sequence ({n} cels · ZIP)',
    labelSheet: 'Sprite Sheet PNG',

    resultDoneTitle: '{label} ready ({kb} KB)',
    resultHintMobileShare: 'Use "Save to Photos / Share" to save to Camera Roll, or long-press the preview.',
    resultHintMobileFallback: 'Long-press the preview or tap "Download File" to save.',
    resultHintDesktop: 'Download started ({fname}). Use the button below to save again.',
  },

  zh: {
    pageTitle: 'LINE BOIL STUDIO｜无AI・手绘线条抖动生成器',
    dropTitle: '将图片拖放到此处加载',
    dropSub: '支持 PNG（透明）・JPG・WebP・SVG ／ 100%浏览器本地处理',

    badgeNoAi: '无AI · 本地处理',
    badgeNoAiTitle: '不使用生成式AI，画作零上传，100%在浏览器本地处理',
    brandSub: '手绘动画风线条抖动生成工具',

    sampleLabel: '示例',
    sampleChina: '中华娘',
    sampleMidori: 'Midori',
    uploadBtn: '打开图片',
    panelComp: '合成预览',
    panelInspector: '效果控件',

    maxSizeLabel: '输出长边',
    size512: '512px（表情包轻量）',
    size800: '800px（标准流畅）',
    size1200: '1200px（高清MV）',
    size1600: '1600px（大尺寸）',
    sizeOrig: '保持原尺寸',

    playBtnPlay: '▶ 播放',
    playBtnPause: '⏸ 暂停',
    playBtnTitle: '播放 / 暂停 (Space)',
    celOriginal: 'ORIGINAL',
    celTabTitle: '查看第 {n} 帧',

    onionSkinBtn: '洋葱皮',
    onionSkinTitle: '以红蓝半透明叠加前后帧',
    compareOrigBtn: '长按对比原图',
    compareOrigTitle: '按住按钮对比原始画面',
    protectBrushBtn: '保护笔刷',
    protectBrushTitle: '涂抹不想抖动的区域将其锁定',

    brushBadge: '保护蒙版编辑中（蓝色区域保持静止）',
    brushPaint: '涂抹（锁定）',
    brushErase: '橡皮擦',
    brushSizeLabel: '大小',
    clearMaskBtn: '清空蒙版',

    exportHeading: '渲染队列 / 导出',
    exportSub: '纯浏览器本地编码',
    videoSecLabel: '视频时长',
    secUnit: '{n}秒',

    expGifTitle: '动图 GIF',
    expGifDesc: '支持透明 · 社交通用',
    expApngTitle: '透明 APNG',
    expApngDesc: '32位全彩透明',
    expVideoTitle: '循环视频',
    expVideoDesc: 'X / 抖音 / 视频号',
    expZipTitle: '序列帧 (ZIP)',
    expZipDesc: 'AE / 剪映 / CSP',
    expSheetTitle: '精灵图集',
    expSheetDesc: '游戏与网页开发',

    shareFileBtn: '保存到相册 / 分享',
    directDownloadBtn: '下载文件',
    closeBtn: '关闭',

    sec1Title: '预设',
    rerollSeedPrefix: '随机种子',
    rerollSeedTitle: '重新生成随机抖动波形',

    sec2Title: '作画模式与帧率',
    modeEdgeTitle: '轮廓优先',
    modeEdgeDesc: '仅抖动线条（防五官变形）',
    modeStdTitle: '整体抖动',
    modeStdDesc: '适合表情包与文字',
    modeCelTitle: '手绘错色',
    modeCelDesc: '线稿与色块独立抖动',
    modeSketchTitle: '线稿提取',
    modeSketchDesc: '转换为原画铅笔线',

    frameCountLabel: '循环帧数',
    frameCountUnit: '{n}帧',
    fpsLabel: '帧率 (FPS)',

    sec3Title: '线条抖动参数',
    resetParamsBtn: '恢复默认',
    boilAmountLabel: '抖动幅度',
    boilScaleLabel: '波纹周期（越小越密）',
    roughAmountLabel: '笔尖粗糙感',
    strokePulseLabel: '线宽波动',
    paperJitterLabel: '纸张微移',
    edgeFocusLabel: '轮廓集中度',
    celOffsetLabel: '上色错位幅度',
    inkColorLabel: '墨水颜色',
    sketchThresholdLabel: '线条灵敏度',
    sketchWashLabel: '原图底色保留',

    sec4Title: '背景设置',
    bgTrans: '透明',
    bgPaper: '米色纸',
    bgWhite: '纯白',
    bgCustom: '自定义',
    hintPaste: '支持 <kbd>⌘V</kbd> / <kbd>Ctrl+V</kbd> 直接粘贴剪贴板图片',

    presets: {
      'indie-mv': { name: '经典独立MV', desc: '仅边缘抖动的标准3帧循环' },
      'yuru-stamp': { name: '表情包强抖', desc: '适合Q版角色与贴纸' },
      'fine-pen': { name: '细腻钢笔立绘', desc: '五官不崩坏的轻微抖动' },
      'retro-cel': { name: '复古错色赛璐璐', desc: '线与色块分离抖动' },
      'genga-sketch': { name: '原画线稿提取', desc: '转换为手绘铅笔线稿' },
      'emo-rock': { name: '强烈粗犷墨线', desc: '适合高潮镜头的剧烈震动' },
    },

    msgPasted: '已从剪贴板导入图片',
    msgEncodingGif: '正在生成 GIF…',
    msgEncodingApng: '正在生成透明 APNG…',
    msgEncodingVideo: '正在编码循环视频（{sec}秒）… {pct}%',
    msgEncodingZip: '正在打包 PNG 序列帧 (ZIP)…',
    msgEncodingSheet: '正在生成精灵图集 PNG…',
    msgError: '错误: {err}',
    msgShareError: '无法打开分享菜单: {err}',

    labelGif: 'GIF 动图',
    labelApng: '透明 APNG',
    labelVideo: '循环视频（{ext}）',
    labelZip: '透明 PNG 序列帧（{n}帧 · ZIP）',
    labelSheet: '精灵图集 PNG',

    resultDoneTitle: '{label} 已生成（{kb} KB）',
    resultHintMobileShare: '点击「保存到相册 / 分享」存入相册，或长按左侧预览图保存。',
    resultHintMobileFallback: '长按左侧预览图或点击「下载文件」保存。',
    resultHintDesktop: '已开始下载（{fname}）。如需重新保存请点击下方按钮。',
  },

  ko: {
    pageTitle: 'LINE BOIL STUDIO｜AI 미사용 · 손그림 라인 보일 생성기',
    dropTitle: '이미지를 여기에 드롭하여 불러오기',
    dropSub: 'PNG(투명 지원) · JPG · WebP · SVG ／ 100% 브라우저 로컬 처리',

    badgeNoAi: 'AI 미사용 · 로컬 처리',
    badgeNoAiTitle: '생성형 AI 미사용 · 외부 서버 전송 없이 브라우저 내부에서만 처리됩니다',
    brandSub: '손그림 애니메이션 라인 보일 생성 도구',

    sampleLabel: '샘플',
    sampleChina: '차이나',
    sampleMidori: '미도리',
    uploadBtn: '이미지 열기',
    panelComp: '컴포지션',
    panelInspector: '이펙트 컨트롤',

    maxSizeLabel: '출력 긴 변',
    size512: '512px (이모티콘)',
    size800: '800px (표준)',
    size1200: '1200px (고화질 MV)',
    size1600: '1600px (대형)',
    sizeOrig: '원본 크기',

    playBtnPlay: '▶ 재생',
    playBtnPause: '⏸ 정지',
    playBtnTitle: '재생 / 일시정지 (Space)',
    celOriginal: 'ORIGINAL',
    celTabTitle: '{n}번째 프레임 보기',

    onionSkinBtn: '어니언 스킨',
    onionSkinTitle: '이전·다음 프레임을 빨강·파랑 투사로 겹쳐 확인합니다',
    compareOrigBtn: '원본 비교',
    compareOrigTitle: '누르고 있는 동안 원본 그림을 표시합니다',
    protectBrushBtn: '보호 브러시',
    protectBrushTitle: '흔들리지 않게 고정할 영역을 칠해 보호합니다',

    brushBadge: '보호 마스크 편집 중 (파란 영역은 고정됩니다)',
    brushPaint: '칠하기 (고정)',
    brushErase: '지우개',
    brushSizeLabel: '크기',
    clearMaskBtn: '마스크 지우기',

    exportHeading: '렌더 큐 / 내보내기',
    exportSub: '브라우저 로컬 인코딩',
    videoSecLabel: '영상 길이',
    secUnit: '{n}초',

    expGifTitle: '애니메이션 GIF',
    expGifDesc: '투명 지원 · X / 디스코드',
    expApngTitle: '투명 APNG',
    expApngDesc: '32bit 풀컬러 투명',
    expVideoTitle: '루프 영상',
    expVideoDesc: 'X / 틱톡 / 릴스용',
    expZipTitle: '연번 PNG (ZIP)',
    expZipDesc: 'AE / 캡컷 / 클튜용',
    expSheetTitle: '스프라이트 시트',
    expSheetDesc: '게임 · 웹 구현용',

    shareFileBtn: '사진 앱에 저장 / 공유',
    directDownloadBtn: '파일로 저장',
    closeBtn: '닫기',

    sec1Title: '프리셋',
    rerollSeedPrefix: '시드 재생성',
    rerollSeedTitle: '흔들림 난수 패턴을 새로 생성합니다',

    sec2Title: '작화 모드 · 타이밍',
    modeEdgeTitle: '윤곽선 우선',
    modeEdgeDesc: '선만 흔들기 (얼굴 보호)',
    modeStdTitle: '전체 흔들림',
    modeStdDesc: '이모티콘 · 로고용',
    modeCelTitle: '수작업 색 어긋남',
    modeCelDesc: '선과 채색 개별 흔들림',
    modeSketchTitle: '선화 추출',
    modeSketchDesc: '원화 스케치로 변환',

    frameCountLabel: '루프 매수',
    frameCountUnit: '{n}장',
    fpsLabel: '프레임레이트',

    sec3Title: '선 떨림 파라미터',
    resetParamsBtn: '초기값 복원',
    boilAmountLabel: '선 흔들림 폭',
    boilScaleLabel: '너울 주기 (작을수록 세밀)',
    roughAmountLabel: '펜촉 거칠기',
    strokePulseLabel: '선 굵기 변화',
    paperJitterLabel: '용지 미세 유격',
    edgeFocusLabel: '윤곽선 집중도',
    celOffsetLabel: '채색 어긋남 폭',
    inkColorLabel: '잉크 색상',
    sketchThresholdLabel: '선화 검출 민감도',
    sketchWashLabel: '원본 색감 유지',

    sec4Title: '배경 설정',
    bgTrans: '투명',
    bgPaper: '크림지',
    bgWhite: '흰색',
    bgCustom: '색상 지정',
    hintPaste: '클립보드 이미지를 <kbd>⌘V</kbd> / <kbd>Ctrl+V</kbd> 로 바로 붙여넣기',

    presets: {
      'indie-mv': { name: '정석 인디 MV', desc: '윤곽선 중심의 표준 3프레임 루프' },
      'yuru-stamp': { name: '이모티콘 강함', desc: 'SD 캐릭터 · 스탬프용 큰 흔들림' },
      'fine-pen': { name: '섬세한 펜화', desc: '얼굴 왜곡을 억제한 절제된 흔들림' },
      'retro-cel': { name: '레트로 색 어긋남', desc: '선과 채색이 따로 흔들리는 셀 느낌' },
      'genga-sketch': { name: '원화 스케치 추출', desc: '손그림 원화 선화로 변환' },
      'emo-rock': { name: '강렬한 잉크 떨림', desc: '강조 컷용 거친 흔들림' },
    },

    msgPasted: '클립보드에서 이미지를 불러왔습니다',
    msgEncodingGif: '애니메이션 GIF 생성 중…',
    msgEncodingApng: '투명 APNG 생성 중…',
    msgEncodingVideo: '루프 영상({sec}초) 인코딩 중… {pct}%',
    msgEncodingZip: '연번 PNG (ZIP) 압축 중…',
    msgEncodingSheet: '스프라이트 시트 PNG 생성 중…',
    msgError: '오류: {err}',
    msgShareError: '공유 시트를 열 수 없습니다: {err}',

    labelGif: '애니메이션 GIF',
    labelApng: '투명 APNG',
    labelVideo: '루프 영상 ({ext})',
    labelZip: '연번 투명 PNG ({n}장 · ZIP)',
    labelSheet: '스프라이트 시트 PNG',

    resultDoneTitle: '{label} 생성 완료 ({kb} KB)',
    resultHintMobileShare: '「사진 앱에 저장 / 공유」로 저장하거나 왼쪽 미리보기를 길게 눌러 저장하세요.',
    resultHintMobileFallback: '왼쪽 미리보기를 길게 누르거나 「파일로 저장」을 눌러주세요.',
    resultHintDesktop: '다운로드가 시작되었습니다 ({fname}). 다시 저장하려면 아래 버튼을 누르세요.',
  },
};

export function detectInitialLang() {
  try {
    const saved = localStorage.getItem('lineboil_lang');
    if (saved && SUPPORTED_LANGS.includes(saved)) return saved;
  } catch {
    // ignore storage errors
  }

  const navLangs = navigator.languages && navigator.languages.length
    ? navigator.languages
    : [navigator.language || 'ja'];

  for (const raw of navLangs) {
    const low = String(raw || '').toLowerCase();
    if (low.startsWith('ja')) return 'ja';
    if (low.startsWith('ko')) return 'ko';
    if (low.startsWith('zh')) return 'zh';
    if (low.startsWith('en')) return 'en';
  }
  return 'ja';
}

export function formatStr(template, vars = {}) {
  return String(template || '').replace(/\{(\w+)\}/g, (_, k) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`
  );
}
