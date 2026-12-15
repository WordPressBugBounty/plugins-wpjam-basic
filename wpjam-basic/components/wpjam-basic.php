<?php
/*
Name: 优化设置
URI: https://mp.weixin.qq.com/s/zkA0Nx4u81PCZWByQq3iiA
Description: 优化设置通过屏蔽和增强功能来加快 WordPress 的加载
Version: 2.0
*/
class WPJAM_Basic{
	public static function __callStatic($method, $args){
		return wpjam_call_option(static::class, $method, ...$args);
	}

	public static function get_sections(){
		return [
			'disabled' => ['title'=>'功能屏蔽',	'fields'=>[
				'basic' => ['title'=>'常规功能',	'fields'=>[
					'disable_revisions'	=> [
						'label'	=> '屏蔽文章修订功能，精简文章表数据。',
						'value'	=> 1,
						'hooks'	=> function(){
							if(!defined('WP_POST_REVISIONS')){
								define('WP_POST_REVISIONS', false);
							}

							wpjam_hooks([
								['init', fn()=> wpjam_each(['post', 'page'], fn($pt)=> remove_post_type_support($pt, 'revisions'))],
								['-', 'pre_post_update', 'wp_save_post_revision']
							]);
						}
					],
					'disable_trackbacks'	=> [
						'label'	=> '彻底关闭Trackback，防止垃圾留言。',
						'value'	=> 1,
						'hooks'	=> [
							['init', function(){
								$GLOBALS['wp']->remove_query_var('tb');

								wpjam_each(['post', 'page'], fn($pt)=> remove_post_type_support($pt, 'trackbacks'));
							}],
							['xmlrpc_methods', '-', ['pingback.ping', 'pingback.extensions.getPingbacks']],
							['-', [
								['do_pings',		'do_all_pings'],		//禁用 pingbacks, enclosures, trackbacks
								['publish_post',	'_publish_post_hook']	//去掉 _encloseme 和 do_ping 操作。
							]],
						]
					],
					'disable_xml_rpc'	=> [
						'label'	=> '关闭XML-RPC功能，只在后台发布文章。',
						'value'	=> 1,
						'hooks'	=> [
							['xmlrpc_enabled',	'__return_false'],
							['xmlrpc_methods',	'__return_empty_array'],
							['-', 'xmlrpc_rsd_apis', 'rest_output_rsd']
						]
					],
					'disable_batch_rest'	=> [
						'label'	=> '关闭REST API批量处理端点（<code>wp-json/batch</code>）',
						'hooks'	=> ['rest_pre_dispatch', 'maybe', fn($server, $request)=> str_starts_with(strtolower(untrailingslashit($request->get_route())), '/batch/') ? new WP_Error('rest_batch_disabled', '批量 API 已被禁用', ['status'=>401]) : null, 0, 3]
					],
					'disable_random_redirect'=> [
						'label'	=> '关闭随机跳转，防止一些隐藏内容被访问到。',
						'hooks'	=> ['wp_enable_random_content_redirect', '__return_false']
					],
					'disable_auto_update'	=> [
						'label'	=> '关闭自动更新功能，手动或SSH方式更新。',
						'hooks'	=> [
							['automatic_updater_disabled', '__return_true'],
							['-', [
								['init', 'wp_schedule_update_checks'],
								...array_map(fn($v)=> [$v, $v], ['wp_version_check', 'wp_update_plugins', 'wp_update_themes']),
								['admin_init', ['_maybe_update_core', '_maybe_update_plugins', '_maybe_update_themes']]
							]],
						]
					],
					'disable_feed'	=> [
						'label'	=> '屏蔽站点Feed，防止文章被快速被采集。',
						'hooks'	=> ['template_redirect', fn()=> is_feed() && wp_die('Feed已经关闭, 请访问<a href="'.get_bloginfo('url').'">网站首页</a>！', 'Feed关闭', 200)]
					],
					'disable_admin_email_check'	=> [
						'label'	=> '屏蔽站点管理员邮箱定期验证功能。',
						'hooks'	=> ['admin_email_check_interval', '__return_zero']
					],
				]],
				'convert' => ['title'=>'转换功能',	'fields'=>[
					'disable_emoji'	=> [
						'label'	=> '屏蔽Emoji转换成图片功能，直接使用Emoji。',
						'value'	=> 1,
						'hooks'	=> [
							['-', [
								['wp_head, embed_head',	'print_emoji_detection_script'],
								['wp_print_styles',		'print_emoji_styles'],
								['wp_mail',				'wp_staticize_emoji_for_email'],
								['the_content_feed, comment_text_rss',	'wp_staticize_emoji'],
							]],
							['emoji_svg_url',	'__return_empty_string'],
							['tiny_mce_plugins', '-', ['wpemoji']],
							['admin_init', fn()=> wpjam_hooks('-', [
								['admin_print_scripts',	'print_emoji_detection_script'],
								['admin_print_styles',	'print_emoji_styles']
							])]
						]
					],
					'disable_texturize'	=> [
						'label'	=> '屏蔽字符转换成格式化的HTML实体功能。',
						'value'	=> 1,
						'hooks'	=> ['run_wptexturize', '__return_false']
					],
					'disable_capital_P_dangit'	=>[
						'label'	=> '屏蔽WordPress大小写修正，自行决定如何书写。',
						'value'	=> 1,
						'hooks'	=> ['-', 'the_content, the_title, wp_title, document_title, comment_text, widget_text_content', 'capital_P_dangit']
					],
				]],
				'backend' => ['title'=>'后台功能',	'fields'=>[
					'disable_privacy'			=>[
						'label'	=> '移除为欧洲通用数据保护条例生成的页面。',
						'value'	=> 1,
						'hooks'	=> [
							['-', [
								['user_request_action_confirmed',		['_wp_privacy_account_request_confirmed', '_wp_privacy_send_request_confirmation_notification']],
								['wp_privacy_personal_data_exporters',	['wp_register_comment_personal_data_exporter', 'wp_register_media_personal_data_exporter', 'wp_register_user_personal_data_exporter']],
								['wp_privacy_personal_data_erasers',	'wp_register_comment_personal_data_eraser'],
								['init',								'wp_schedule_delete_old_privacy_export_files'],
								['wp_privacy_delete_old_export_files',	'wp_privacy_delete_old_export_files']
							]],
							['option_wp_page_for_privacy_policy', '__return_zero'],
							['admin_menu', fn()=> wpjam_call_multiple('remove_submenu_page', [
								['options-general.php',	'options-privacy.php'],
								['tools.php',			'export-personal-data.php'],
								['tools.php',			'erase-personal-data.php']
							]), 11],
							['admin_init', fn()=> wpjam_hooks('-', [
								['admin_init',				['WP_Privacy_Policy_Content', 'text_change_check']],
								['edit_form_after_title',	['WP_Privacy_Policy_Content', 'notice']],
								['admin_init',				['WP_Privacy_Policy_Content', 'add_suggested_content']],
								['post_updated',			['WP_Privacy_Policy_Content', '_policy_page_updated']],
								['list_pages',				'_wp_privacy_settings_filter_draft_page_titles'],
							]), 1]
						]
					],
					'disable_dashboard_primary'	=> [
						'label'	=> '移除仪表盘的「WordPress 活动及新闻」。',
						'hooks' => ['do_meta_boxes', fn($screen, $context)=> remove_meta_box('dashboard_primary', $screen, $context), 10, 2]
					],
					'disable_backend'	=> ['before'=>'移除后台界面右上角：',	'sep'=>'&emsp;',	'type'=>'fields',	'fields'=>[
						'disable_help_tabs'	=>[
							'label'	=> '帮助',
							'hooks'	=> ['in_admin_header', fn()=> $GLOBALS['current_screen']->remove_help_tabs()]
						],
						'disable_screen_options' =>[
							'label'	=> '选项',
							'hooks'	=> [
								['screen_options_show_screen',	'__return_false'],
								['hidden_columns', '__return_empty_array']
							]
						],
					]]
				]],
				'page' => ['title'=>'页面功能',	'fields'=>[
					'disable_head_links'	=> [
						'label'	=> '移除页面头部版本号和服务发现标签代码。',
						'hooks'	=> [
							['-', [
								['wp_head', ['rsd_link', 'wlwmanifest_link', 'feed_links_extra', 'index_rel_link', 'parent_post_rel_link', 'start_post_rel_link', 'adjacent_posts_rel_link_wp_head','wp_shortlink_wp_head', 'rest_output_link_wp_head']],
								['template_redirect', ['wp_shortlink_header', 'rest_output_link_header']]
							]],
							['the_generator', '__return_empty_string'],
							['style_loader_src, script_loader_src', fn($src)=> preg_replace('/[\&\?]ver='.preg_quote($GLOBALS['wp_version']).'(&|$)/', '', $src ?: '')]
						]
					],
					'disable_admin_bar'	=> [
						'label'	=> '移除工具栏和后台个人资料中工具栏相关选项。',
						'hooks'	=> ['show_admin_bar', '__return_false']
					]
				]],
				'embed' => ['title'=>'嵌入功能',	'fields'=>[
					'disable_autoembed'	=> [
						'label'	=> '禁用Auto Embeds功能，加快页面解析速度。',
						'hooks' => ['-', [
							['edit_form_advanced, edit_page_form', [$GLOBALS['wp_embed'], 'maybe_run_ajax_cache']],
							['the_content, widget_text_content, widget_block_content',	[$GLOBALS['wp_embed'], 'autoembed']]
						]]
					],
					'disable_embed'	=> [
						'label'	=> '屏蔽嵌入其他WordPress文章的Embed功能。',
						'hooks'	=> [
							['init', fn()=> $GLOBALS['wp']->remove_query_var('embed')],
							['-', 'wp_head', ['wp_oembed_add_discovery_links', 'wp_oembed_add_host_js']]
						]
					],
				]],
				'gutenberg' => ['title'=>'古腾堡编辑器',	'fields'=>[
					'disable_block_editor'	=> [
						'label'	=> '屏蔽Gutenberg编辑器，换回经典编辑器。',
						'hooks'	=> ['use_block_editor_for_post_type', '__return_false']
					],
					'disable_widgets_block_editor'	=> [
						'label'	=> '屏蔽小工具区块编辑器模式，切换回经典模式。',
						'hooks'	=> ['gutenberg_use_widgets_block_editor, use_widgets_block_editor', '__return_false']
					]
				]],
			]],
			'enhance' => ['title'=>'增强优化',	'fields'=>[
				'static_cdn' => [
					'title'		=> '前端公共库',
					'options'	=> wpjam_fill(self::get_items('static_cdn'), fn($v)=> parse_url($v, PHP_URL_HOST)),
					'hooks'		=> ['style_loader_src, script_loader_src',	[static::class, 'static_cdn']]
				],
				'gravatar' => ['title'=>'Gravatar加速', 'type'=>'fieldset', 'fields'=>[
					'gravatar'=>[
						'after'		=>'加速服务',
						'options'	=> wpjam_options(self::get_items('gravatar'), ['type'=>'select'])+['custom'=>[
							'title'		=> '自定义',
							'fields'	=> ['gravatar_custom'=>['placeholder'=>'请输入 Gravatar 加速服务地址']]
						]]
					]
				]],
				'google_fonts' => ['title'=>'Google字体加速', 'type'=>'fieldset', 'fields'=>[
					'google_fonts'	=> [
						'after'		=> '加速服务',
						'hooks'		=> fn($value)=> add_filter('wpjam_html', fn($html)=> static::google_font($value, $html)),
						'options'	=> wpjam_options(self::get_items('google_font'), ['type'=>'select'])+['custom'=>['title'=>'自定义', 'fields'=>self::google_font()]]
					]
				]],
				'x-frame-options' => [
					'title'		=> 'Frame嵌入',
					'options'	=> [''=>'所有网页', 'SAMEORIGIN'=>'只允许同域名网页', 'DENY'=>'不允许任何网页'],
					'hooks'		=> fn($value)=> add_action('send_headers', fn()=> header('X-Frame-Options: '.$value))
				],
				'no_category_base' => [
					'title'		=> '分类链接简化',
					'fields'	=> ['no_category_base'=>[
						'label'		=> '去掉分类目录链接中的 category。',
						'fields'	=> ['no_category_base_for'=>[
							'before'	=> '分类模式：',
							'options'	=> array_column(get_taxonomies(['public'=>true, 'hierarchical'=>true], 'objects'), 'label', 'name'),
							'hooks'		=> function($value){
								wpjam_hook('register_taxonomy_args', '+', fn($name)=> $name == $value ? ['permastruct'=>'%'.$name.'%'] : [], 8, 2);

								if($value == 'category' && try_prefix($_SERVER['REQUEST_URI'], '-', '/category/')){
									wpjam_hook('template_redirect', fn()=> wp_redirect(site_url($_SERVER['REQUEST_URI']), 301));
								}
							}
						]]
					]],
				],
				'timestamp_file_name' => [
					'title'	=> '图片时间戳',
					'label'	=> '给上传的图片加上时间戳，防止大量的SQL查询。',
					'hooks'	=> ['wp_handle_sideload_prefilter, wp_handle_upload_prefilter', '+', fn($file)=> empty($file['md5_filename']) ? ['name'=> time().'-'.$file['name']] : []]
				],
				'optimized_by_wpjam' => [
					'title'	=> 'WPJAM Basic',
					'label'	=> '在网站底部显示：Optimized by WPJAM Basic。'
				]
			]]
		];
	}

	public static function static_cdn($src=null){
		$hosts	= self::get_items('static_cdn');
		$host	= self::get_setting('static_cdn');
		$host	= $host && in_array($host, $hosts) ? $host : $hosts[0];

		return isset($src) ? ($src && !str_starts_with($src, $host) ? str_replace(array_diff($hosts, [$host]), $host, $src) : $src) : $host;
	}

	public static function google_font($value='fields', $html=null){
		$map	= [
			'googleapis_fonts'			=> '//fonts.googleapis.com',
			'googleapis_ajax'			=> '//ajax.googleapis.com',
			'googleusercontent_themes'	=> '//themes.googleusercontent.com',
			'gstatic_fonts'				=> '//fonts.gstatic.com'
		];

		if($value == 'fields'){
			return wpjam_map($map, fn($v)=> ['placeholder'=>'请输入'.str_replace('//', '', $v).'加速服务地址']);
		}

		return str_replace(array_values($map), ($value == 'custom'
			? wpjam_map($map, fn($v, $k)=> str_replace(['http://','https://'], '//', self::get_setting($k) ?: $v))
			: self::get_item($value.'[replace]', 'google_font')
		), $html);
	}

	public static function avatar_data($id_or_email, $args){
		if(is_numeric($id_or_email)){
			$user_id	= $id_or_email;
		}elseif(is_string($id_or_email)){
			$email		= $id_or_email;
		}elseif(is_object($id_or_email)){
			if(isset($id_or_email->comment_ID)){
				$comment	= get_comment($id_or_email);
				$user_id	= $comment->user_id;
				$email		= $comment->comment_author_email;
				$avatarurl	= get_comment_meta($comment->comment_ID, 'avatarurl', true);
			}elseif($id_or_email instanceof WP_User){
				$user_id	= $id_or_email->ID;
			}elseif($id_or_email instanceof WP_Post){
				$user_id	= $id_or_email->post_author;
			}
		}

		$user_id	??= 0;
		$email		??= '';

		if($avatarurl = ($avatarurl ?? '') ?: ($user_id ? get_user_meta($user_id, 'avatarurl', true) : '')){
			return ['found_avatar'=>true, 'url'=>wpjam_get_thumbnail($avatarurl, $args)];
		}

		static $filter;

		$filter	??= add_filter('get_avatar_url', function($url){
			$name	= self::get_setting('gravatar');
			$value	= $name == 'custom' ? self::get_setting('gravatar_custom') : ($name ? self::get_item($name.'[url]', 'gravatar') : '');

			return $value ? str_replace(array_map(fn($v)=> $v.'gravatar.com/avatar/', ['https://secure.', 'http://0.', 'http://1.', 'http://2.']), $value, $url) : $url;
		});

		return ['user_id'=>$user_id, 'email'=>$email];
	}

	public static function add_hooks(){
		self::add_items([
			'https://cdnjs.cloudflare.com/ajax/libs',
			'https://s4.zstatic.net/ajax/libs',
			'https://cdnjs.snrat.com/ajax/libs',
			'https://lib.baomitu.com',
			'https://cdnjs.loli.net/ajax/libs',
			'https://use.sevencdn.com/ajax/libs',
		], 'static_cdn');

		self::add_items([
			'geekzu'	=> ['title'=>'极客族',		'url'=>'https://sdn.geekzu.org/avatar/'],
			'loli'		=> ['title'=>'loli',		'url'=>'https://gravatar.loli.net/avatar/'],
			'sep_cc'	=> ['title'=>'sep.cc',		'url'=>'https://cdn.sep.cc/avatar/'],
			'7ed'		=> ['title'=>'7ED',			'url'=>'https://use.sevencdn.com/avatar/'],
			'cravatar'	=> ['title'=>'Cravatar',	'url'=>'https://cravatar.cn/avatar/'],
		], 'gravatar');

		self::add_items([
			'geekzu'	=> ['title'=>'极客族',	'replace'=>['//fonts.geekzu.org', '//gapis.geekzu.org/ajax', '//gapis.geekzu.org/g-themes', '//gapis.geekzu.org/g-fonts']],
			'loli'		=> ['title'=> 'loli',	'replace'=>['//fonts.loli.net', '//ajax.loli.net', '//themes.loli.net', '//gstatic.loli.net']],
			'ustc'		=> ['title'=>'中科大',	'replace'=>['//fonts.lug.ustc.edu.cn', '//ajax.lug.ustc.edu.cn', '//google-themes.lug.ustc.edu.cn', '//fonts-gstatic.lug.ustc.edu.cn']]
		], 'google_font');

		wpjam_hook('pre_get_avatar_data', '+', [self::class, 'avatar_data'], 10, 2);
	}
}

wpjam_register_option('wpjam-basic', [
	'title'			=> '优化设置',
	'model'			=> 'WPJAM_Basic',
	'summary'		=> __FILE__,
	'site_default'	=> true,
	'field_hooks'	=> true,
	'field_default'	=> true,
	'menu_page'		=> ['menu_title'=>'WPJAM', 'sub_title'=>'优化设置', 'position'=>'58.99', 'icon'=>[
		'icon'		=> 'core-admin/trending-up',
		'dashicon'	=> 'chart-line'
	]]
]);

function wpjam_basic_get_setting($name, ...$args){
	return WPJAM_Basic::get_setting($name, ...$args);
}

function wpjam_basic_update_setting($name, $value){
	return WPJAM_Basic::update_setting($name, $value);
}

function wpjam_basic_delete_setting($name){
	return WPJAM_Basic::delete_setting($name);
}

function wpjam_add_basic_sub_page($sub_slug, $args=[]){
	wpjam_add_menu_page($sub_slug, ['parent'=>'wpjam-basic']+$args);
}

function wpjam_register_gravatar($name, $args){
	return WPJAM_Basic::add_item($name, $args, 'gravatar');
}

function wpjam_register_google_font($name, $args){
	return WPJAM_Basic::add_item($name, $args, 'google_font');
}

function wpjam_add_static_cdn($host){
	return WPJAM_Basic::add_item(null, $host, 'static_cdn');
}

function wpjam_get_static_cdn(){
	return WPJAM_Basic::static_cdn();
}
