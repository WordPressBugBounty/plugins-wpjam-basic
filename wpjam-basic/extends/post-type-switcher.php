<?php
/*
Name: 文章类型转换器
URI: https://mp.weixin.qq.com/s/UPelWNVrolGCzi5POKJUaw
Description: 可以将文章在多种文章类型中进行转换。
Version: 1.0
Admin: true
*/
class WPJAM_Post_Type_Switcher{
	public static function get_options(){
		foreach(get_post_types(['show_ui'=>true], 'objects') as $ptype => $pt_object){
			if($ptype != 'attachment' && !str_starts_with($ptype, 'wp_') && current_user_can($pt_object->cap->publish_posts)){
				$options[$ptype]	= wpjam_post_type($ptype, 'title');
			}
		}

		return $options ?? [];
	}

	public static function set($post_id, $ptype){
		if($ptype && get_post_type($post_id) != $ptype){
			if(!post_type_exists($ptype) || !current_user_can(get_post_type_object($ptype)->cap->publish_posts)){
				return new WP_Error('invalid_post_type');
			}

			return wpjam_then(
				set_post_type($post_id, $ptype),
				['type'=>'redirect', 'url'=>admin_url('edit.php?post_type='.$ptype.'&id='.$post_id)]
			);
		}

		return ['notice'=>'未修改文章类型'];
	}

	public static function load($screen){
		if($screen->base == 'edit'){
			wpjam_register_list_table_action('set_post_type', [
				'title'			=> '修改类型',
				'page_title'	=> '修改类型',
				'submit_text'	=> '修改',
				'callback'		=> fn($post_id, $data)=> self::set($post_id, $data['post_type']),
				'fields'		=> ['post_type'=>['title'=>'文章类型', 'options'=>self::get_options()]]
			]);
		}elseif($screen->base == 'post'){
			if($screen->is_block_editor
				|| $screen->post_type == 'attachment'
				|| !current_user_can(get_post_type_object($screen->post_type)->cap->publish_posts)
			){
				return;
			}

			add_action('wp_after_insert_post', fn($pid)=> !(defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) && current_user_can('edit_post', $pid) && ($_REQUEST['ptype'] ?? '') && self::set($pid, $_REQUEST['ptype']), 999);

			add_action('post_submitbox_misc_actions', function(){
			?>

			<div class="misc-pub-section post-type-switcher">
				<label for="ptype">文章类型：</label>

				<a href="javascript:;" class="hide-if-no-js"><?php _e( 'Edit' ); ?></a>

				<div class="hidden">
					<?php echo wpjam_field(['key'=>'ptype', 'value'=>get_post_type(), 'options'=>self::get_options()]); ?>

					<a href="javascript:;" class="hide-if-no-js button"><?php _e( 'OK' ); ?></a>
					<a href="javascript:;" class="hide-if-no-js button-cancel"><?php _e( 'Cancel' ); ?></a>
				</div>

			</div>

			<?php
			});

			wpjam_style(<<<'CSS'
			.post-type-switcher{
				&:not(:has(.hidden)){
					> a{display:none;}
				}

				&::before{content:'\f109'; font:400 20px/1 dashicons; speak:none; display:inline-block; padding:0 2px 0 0; top:0; left:-1px; position:relative; vertical-align:top; text-decoration:none !important; color:#888;}

				> div{margin-top: 3px;}
			}
			CSS);

			wpjam_script(<<<'JS'
			let value	= $('#ptype').val();

			$('.post-type-switcher').on('click', 'a', function(e){
				if($(this).hasClass('button') || $(this).hasClass('button-cancel')){
					let $el	= $(this).parent();

					$el.slideUp(()=> $el.addClass('hidden'));

					if($(this).hasClass('button')){
						$el.siblings('strong').text($('#ptype :selected').text());

						value	= $('#ptype').val();
					}else{
						$('#ptype').val(value);
					}
				}else{
					$(this).next('div').slideDown(function(){
						$(this).removeClass('hidden');
					});
				}
			}).find('label').after('<strong>'+$('#ptype :selected').text()+'</strong>');
			JS);
		}
	}
}

wpjam_add_admin_load([
	'base'	=> ['post','edit'], 
	'model'	=> 'WPJAM_Post_Type_Switcher'
]);
