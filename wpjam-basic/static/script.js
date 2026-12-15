(function($){
	// 通用工具
	$.fn.wpjam_each = function(cb){
		return this.each((i, el)=> cb($(el), i));
	};

	$.fn.wpjam_filter = function(attr, value){
		let cb = typeof attr === 'function' ? attr : null;

		if(!cb){
			let values	= [].concat(value).filter(v => v != null).map(String);

			cb	= ($el)=> values.includes(attr ? $el.attr(attr) : null);
		}

		return this.filter((i, el)=> cb.call(el, $(el), i));
	};

	$.fn.wpjam_on = function(name, selector, callback, options){
		let cb	= !_.isFunction(callback) && $.fn[callback] ? (e, ...args)=> $(e.currentTarget)[callback](e, ...args) : callback;

		let {type, wait=300, ...data}	= options || {};

		if(type == 'throttle'){
			cb	= _.throttle(cb, wait);
		}else if(type == 'debounce' || ['submit', 'change', 'click'].includes(name)){
			cb	= _.debounce(cb, wait, true);
		}

		return this.on(name+'.wpjam', (!selector || selector === 'body') ? null : selector, data, cb);
	};

	$.fn.wpjam_init = function(){
		let init	= this.is('body');
		let rules	= $.fn.wpjam_init.rules;

		if(!rules){
			rules	= $.fn.wpjam_init.rules = [
				['.tabs', 'wpjam_tabs'],
				['table[data-foot]',		$el=> $el.append($('<tfoot>').html($el.find('thead').html()))],
				['[data-indeterminate]',	$el=> $el.prop('indeterminate', true).removeAttr('data-indeterminate')]
			];

			Object.entries($.fn).forEach(([n, cb])=> {
				if(n.startsWith('wpjam_') && (cb.selector || cb.events)){
					cb.selector && rules.push([cb.selector, n]);

					cb.events?.forEach(e=> $('body').wpjam_on(e.name, e.selector || cb.selector, n, e));
				}
			});
		}

		rules.forEach(([sel, cb])=> (init ? this.find(sel).not('form *') : this.find(sel)).wpjam_each($el => typeof cb === 'function' ? cb($el) : $el[cb]()));

		init && this.find('form').wpjam_each($el=> $el.data('initialized') || $el.data('initialized', true).wpjam_init());

		return this;
	};

	$.fn.wpjam_data = function(data){
		Object.entries(data).forEach(([k, v])=> this.attr('data-'+k, Object(v) === v ? JSON.stringify(v) : v));

		return this;
	};

	$.fn.wpjam_place = function(content, replace, placement){
		return this[{before: 'prevAll', after: 'nextAll'}[placement] || 'find'](replace).remove().end()[placement || 'append']($(content));
	};

	$.fn.wpjam_placeTo = function($el, replace, placement){
		$el.wpjam_place(this, replace, placement);

		return this;
	};

	$.fn.wpjam_scroll = function(){
		let $modal	= this.closest('dialog .content');

		if($modal[0]){
			$modal[0].scrollTo({top: this[0].offsetTop - 80, behavior: 'smooth'});
		}else if(this[0]){
			let top	= this.offset().top;
			let dis	= $(window).height() * 0.4;

			(Math.abs(top - $(window).scrollTop()) > dis) && window.scrollTo({top: top - dis, behavior: 'smooth'});
		}

		return this;
	};

	$.fn.wpjam_highlight = function(type){
		this.attr('data-highlight', type || null);

		return type && type !== 'delete' ? this.hide().fadeIn(1000) : this;
	};

	$.fn.wpjam_remove = function(cb){
		return this.fadeOut(400, ()=> this.remove() && cb && cb());
	};

	$.fn.wpjam_timer = function(cancel){
		let timer	= this.data('timer');

		if(cancel){
			timer && timer.cancel();

			return this.removeData('timer');
		}

		if(timer){
			return timer;
		}

		this.data('timer', _.debounce(()=> this.wpjam_timer(true), 2000)).data('timer')();
	};

	// 字段工具
	$.fn.wpjam_control = function(){
		let $field = !this.data('type') && this.is(':checkbox, :radio') ? this.closest('.wpjam-choice') : [];

		return $field[0] ? $field : this;
	};

	$.fn.wpjam_schema = function(key){
		return (this.data('schema') || {})[key];
	};

	$.fn.wpjam_val = function(){
		if(this.prop('disabled')){
			return null;
		}else if(this.is('span')){
			return this.data('value');
		}else if(this.is('.mu-text')){
			return this.find('input').toArray().map(el=> el.value).filter(v => v !== '');
		}else if(this.is('.wpjam-choice')){
			let val	= this.find('input:checked').toArray().map(el => el.value);

			return this.find('input').is(':radio') ? (val.length ? val[0] : null) : val;
		}else if(this.is(':checkbox, :radio')){
			let $field = this.wpjam_control();

			return $field[0] !== this[0] ? $field.wpjam_val() : (this.is(':checked') ? this.val() : (this.is(':checkbox') ? 0 : null));
		}

		return this.val();
	};

	$.fn.wpjam_validate = function(){
		this[0].checkValidity() && this.find('[data-validation]').trigger('validate.wpjam');

		if(!this[0].checkValidity()){
			let $field	= $(this.find('input:invalid')[0] || this.find(':invalid')[0]);
			let custom	= $field.data('custom_validity');

			custom && $field.one('input', ()=> $field[0].setCustomValidity(''))[0].setCustomValidity(custom);

			if(!$field.is(':visible')){
				$field.closest('.tabs').wpjam_tabs('#'+$field.closest('.tab').attr('id'));
				$field.closest('[popover]')[0]?.showPopover();
			}

			return this[0].reportValidity();
		}

		return true;
	};

	$.fn.wpjam_options = function(options){
		let $field	= this.data('type') ? this : this.closest('[data-type]');

		let {type, value, key, sep, multiple: mu}	= $field.data();

		let name	= $field.attr('name')+(mu ? '[]' : '');
		let select	= $field.is('select') || type === 'cascade';
		let decoder	= select && document.createElement('textarea');

		if(type === 'cascade'){
			options	= [{value: '', label: $field.data('show_option_all') || '请选择'}, ...options];
		}

		return this.append(options.map((opt, i)=> {
			if(select){
				decoder.innerHTML	= opt.label ?? '';
				opt	= {...opt, label: decoder.value};
			}

			if(opt.options){
				let {options: go, data={}, ...attr}	= opt;

				return select ? $('<optgroup>').attr(attr).wpjam_data(data).appendTo(this).wpjam_options(go) : '';
			}

			let {label, alias, description, image, class: cls, data={}, ...attr}	= opt;
			let $el	= select ? $('<option>', attr) : $('<label>').addClass(cls);

			$el.wpjam_data(data);

			if(description){
				let $desc	= $field.next('p.description');

				($desc[0] ? $desc : $('<p>').addClass('description').insertAfter($field)).append($('<span>').html(description).wpjam_show_if(key, opt.value));
			}

			if(select){
				return $el.val(value !== null && (alias || []).includes(String(value)) ? value : opt.value).text(label);
			}

			let $input	= $('<input>').addClass('field-key-'+key).attr(attr).attr({
				name,
				type:	mu ? 'checkbox' : 'radio',
				id:		$field.attr('id')+'_'+attr.value
			});

			$el.attr('for', $input.attr('id')).append($input);

			image && $el.addClass('image-'+$input.attr('type')).append(([].concat(image)).slice(0, 2).map(src => $('<img>').attr({src, alt: label})));

			return $el.append(label).after(select || i == options.length - 1 ? '' : sep);
		}));
	};

	$.fn.wpjam_label = function(){
		let $label	= this.prev('span.query-label');

		if($label[0]){
			$label.next('input').val('').change().end().wpjam_remove();
		}else{
			let tag		= this.hasClass('tag-input');
			let custom	= this.data('label');
			let label	= custom || (this.data('type') === 'uploader' ? this.val().split('/').pop() : tag && this.val());

			label && this.before($('<span>', {class:'query-label'}).append([
				$('<span>', {class:'del-item'}).on('click', ()=> this.wpjam_label()),
				tag ? (custom || document.createTextNode(label)) : $('<span>', {class:'truncate-text', text: label}),
			]).addClass(!tag && this.data('class'))).removeData('label').removeAttr('data-label');
		}
	};

	$.fn.wpjam_query = function(term){
		let {data_type, query_args}	= this.data();

		if(term){
			query_args.search	= term;
		}

		let $mu	= this.closest('.mu-text');

		if($mu.wpjam_schema('uniqueItems')){
			query_args.exclude	= $mu.wpjam_val();
		}

		return wpjam.post({
			action:			'wpjam-query',
			_ajax_nonce:	(this.is('select') ? this.parent() : this).data('query_nonce'),
			data_type,
			query_args
		}).then(data => data.errcode ? (data.errmsg && alert(data.errmsg), Promise.reject(data)) : data.items);
	}

	$.fn.wpjam_upload	= function(file){
		let {max_size, key: name, nonce}	= this.data();

		if(max_size && file.size > max_size){
			return alert('文件大小不能超过 '+Math.round(max_size/1024/1024)+'MB');
		}

		this.after('<div class="media-item"><div class="progress"><div class="percent">0%</div><div class="bar"></div></div></div>').prev('span').remove();

		let $media	= this.next('.media-item');
		let data	= new FormData();
		let xhr		= new XMLHttpRequest();
		let fail	= message => {
			$media.remove();
			alert(message || '文件上传失败，请稍后重试。');
		};

		xhr.onerror		= ()=> fail();
		xhr.onabort		= xhr.onerror;
		xhr.ontimeout	= xhr.onerror;

		_.each(wpjam.with_page({
			name,
			accept:	this.attr('accept'),
			action:	'wpjam-upload',
			[name]:	file,
			_ajax_nonce:	nonce
		}), (v, k)=> data.append(k, v));

		xhr.upload.onprogress	= e => {
			let p = Math.round(e.loaded/e.total*100);

			$media.find('.bar').width(p*2).end().find('.percent').text(p+'%');
		};

		xhr.onload	= ()=> {
			let res;

			try{
				res	= JSON.parse(xhr.responseText);
			}catch(e){
				return fail();
			}

			if(!res || typeof res !== 'object'){
				return fail();
			}

			if(xhr.status < 200 || xhr.status >= 300 || res.errcode){
				return fail(res.errmsg);
			}

			this.val(res.path).wpjam_label();
			$media.remove();
		};

		xhr.open('POST', ajaxurl);

		try{
			xhr.send(data);
		}catch(e){
			fail();
		}
	}

	$.fn.wpjam_media = function(callback){
		let {type, item_type, rest, button_text: btn}	= this.data();

		let mu	= this.is('.mu');
		type	= type.substring(mu ? 3 : 0);

		if(this.hasClass('readonly')){
			return;
		}

		let args	= {
			...(wp.media.view.settings.post.id && {frame: 'post'}),
			id: 		'uploader_'+this.prop('id'),
			multiple:	mu,
			title:		btn,
			library	:	{type : ['img', 'image'].includes(type) ? 'image' : item_type},
			// button	: {text: title}
		};

		let frame	= wp.media(args);

		frame.on('open', function(){
			frame.$el.addClass('hide-menu');

			mu && rest && frame.state().get('selection').on('update', function(){
				if(this.length > rest){
					this.reset(this.first(rest));

					alert('最多可以选择'+rest+'个');
				}
			});
		}).on('insert select', function(){
			frame.state().get('selection').map((attachment)=> {
				let data	= attachment.toJSON();
				let qs		= $.param(_.pick(data, 'orientation', 'width', 'height'));
				let value	= data.url+(qs ? '?'+qs : '');

				callback && callback(type == 'img' ? {...data, value : item_type === 'url' ? value : data.id} : value);
			});
		}).open();
	};

	// 组件与交互
	$.fn.wpjam_field = function(){
		let {type, key, value, button_text: btn, multiple: mu, ...data}	= this.data();

		let id		= this.attr('id');
		let name	= this.attr('name')+(mu ? '[]' : '');
		let $wrap;

		if(type == 'textarea'){
			if(!(this.attr('class') || '').includes('-text')){
				this.addClass('wide-text');
			}
		}else if(type == 'color'){
			$wrap	= this.attr('type', 'text').addClass('expandable').val(value).wpColorPicker().closest('.wp-picker-container');

			$wrap.prepend($('<label>').append(['.before', '> button', '> span', '.after'].map(s => $wrap.find(s)))).append($wrap.next('.description'));

			btn && $wrap.find('.wp-color-result-text').text(btn);
		}else if(type == 'timestamp'){
			if(value){
				let formatted	= '';

				if(wpjam.timezone){
					try{
						formatted	= new Intl.DateTimeFormat('sv-SE', {
							timeZone: wpjam.timezone,
							year: 'numeric',
							month: '2-digit',
							day: '2-digit',
							hour: '2-digit',
							minute: '2-digit'
						}).format(new Date(value * 1000)).replace(' ', 'T');
					}catch(e){
						formatted	= '';	
					}
				}

				this.val(formatted ? formatted : (new Date((+value + wpjam.gmt_offset*3600)*1000)).toISOString().slice(0, 16));
			}

			this.attr('type', 'datetime-local');
		}else if(type == 'toggle'){
			value && this.prop('checked', true);
		}else if(['img', 'image', 'file'].includes(type)){
			if(!this.closest('.wpjam-'+type)[0]){
				$wrap	= this.wrap('<div class="wpjam-'+type+'">').parent();

				if(!wpjam.upload_files){
					this.prop('disabled', true);
					$wrap.addClass('disabled');
				}

				this.after('<a class="add-media button">'+(wpjam.media_icon || '')+btn+'</a>');

				(type == 'img' ? this.parent() : this.next('a.button')).on('click.wpjam', (e)=> {
					$(e.target).is('.del-icon') ? this.data('value', '').wpjam_field() : this.wpjam_media(value => this.data('value', value).wpjam_field());
				});
			}

			if(type == 'img'){
				this.prevAll('img, a.del-icon')[value ? 'remove' : 'wpjam_remove']();

				if(value){
					this.val(value.value).before(
						$('<img>', {src:value.url+data.thumb_args}),
						$('<a>', {class:'del-icon del-item'})
					);
				}else{
					this.val('');
				}
			}else{
				this.val(value);
			}
		}else if(type == 'uploader'){
			$wrap	= this.add(this.prev('.before')).add(this.next('.after')).wrapAll('<div class="wpjam-uploader">').parent();

			this.before($('<label class="button">'+btn+'</label>').append($('<input type="file" accept="'+this.attr('accept')+'" hidden>').on('change', e => {
				e.target.files[0] && this.wpjam_upload(e.target.files[0]);
				e.target.value	= '';
			})));

			data.drag_drop && $wrap.addClass('drag-drop').append([
				'<p class="drag-drop-info">'+wp.i18n.__('Drop files to upload', 'default')+'</p>',
				$('<p class="drag-drop-buttons"></p>').append(this)
			]).on('dragover', e => {
				e.preventDefault();
				$wrap.addClass('drag-over');
			}).on('dragleave drop', e => {
				$wrap.removeClass('drag-over');
			}).on('drop', e=> {
				e.preventDefault();
				this.wpjam_upload(e.originalEvent.dataTransfer.files[0]);
			});

			this.wpjam_label();
		}else if(type == 'editor'){
			if(data.editor){
				if(wp.editor){
					wp.editor.remove(id);
					wp.editor.initialize(id, {...data.editor, mediaButtons: wpjam.upload_files});

					this.attr({rows: 10, cols: 40});
				}else{
					console.log('请在页面加载 add_action(\'admin_footer\', \'wp_enqueue_editor\');');
				}
			}
		}else if(type == 'cascade'){
			let keys	= ['data-data_type', 'data-query_args', 'data-filter_key'];
			let attr	= Object.fromEntries(keys.map(k => [k, this.attr(k)]));

			this.addClass('wpjam-cascade').removeAttr(keys.join(' '));

			data.options.forEach((options, i)=> {
				let $select	= $('<select>', {id: id+'_'+i, name: name+'[]'}).addClass('field-key-'+key+'_'+i).appendTo(this).wpjam_options(options);

				if(options.length){
					value[i] && $select.val(value[i]);
				}else{
					i > 0 && $select.addClass('hidden').prop('hidden', true);
				}

				i > 0 && $select.attr(attr).wpjam_show_if(key+'_'+(i-1), '!=', '');
			});
		}else if(['select', 'radio', 'checkbox'].includes(type)){
			let options	= data.options || [];

			if(data.custom){
				let {title, by, key: ck, ...attr}	= data.custom;

				let keys	= options.flatMap(o => o.options ? o.options.map(c => String(c.value)) : [String(o.value)]);
				let diff	= [].concat(value || []).filter(v => !keys.includes(String(v)));
				let $input	= $('<input>').attr({...attr, name, required: 'required'}).addClass('field-key-'+ck).wpjam_show_if(key, by);

				this.wpjam_options([...options, {value: by, label: title}]);

				if(diff.length){
					$input.val(diff[0]);

					value	= mu ? [...[].concat(value).filter(v => keys.includes(String(v))), by] : by;
				}

				type === 'select' ? this.after(['&emsp;', $input]) : this.append($input);
			}else{
				this.wpjam_options(options);
			}

			if(this.is('select')){
				this.val(value != null && this.find('option').wpjam_filter('value', value)[0] ? value : this.find('option:first').val());
			}else{
				let $btn	= type === 'select' && $('<button>', {type: 'button'}).append($('<span>', {class: 'truncate-text', text: data.show_option_all || '请选择'})).prop('popoverTargetElement', this[0]).insertBefore(this.attr('popover', 'auto').wrap('<div class="mu-select"></div>'));

				this.addClass('wpjam-choice direction-'+(data.direction || ($btn || data.sep ? 'column' : 'row')));

				this.on('change.wpjam', 'input', (e)=> {
					let $el	= $(e.target);

					$el.is(':checkbox') ? $el.trigger('validate.wpjam') : this.find('label').removeClass('checked');

					$el.closest('label').toggleClass('checked', $el.is(':checked'));

					$btn && $btn.find('.truncate-text').text(this.find('label.checked').toArray().map(el => $(el).text().trim()).join(', ') || data.show_option_all || '请选择');
				});

				this.find(':checkbox')[0] && this.attr('data-validation', true).on('validate.wpjam', (e)=> {
					let $el	= $(e.target);

					this.find(':checkbox').toArray().forEach(el => el.setCustomValidity(''));

					_.each($el.is('input') ? [$el.is(':checked') ? 'max' : 'min'] : ['min', 'max'], type => {
						let v		= this.wpjam_schema(type+'Items');
						let [c, m]	= type === 'max' ? ['>', '最多'] : ['<', '至少'];

						if(v && wpjam.compare(this.find(':checkbox:checked').length, c, v)){
							let el	= $el.is('input') ? $el[0] : this.find(':checkbox')[0];

							return el.setCustomValidity(m+`选择${v}个`), el.reportValidity(), false;
						}
					});
				});

				value != null && this.attr('id', id+'_options').find('input').wpjam_filter('value', value).trigger("click");
			}
		}

		if($wrap){
			let show_if	= $wrap.find('[data-show_if]').attr('data-show_if');

			show_if	&& $wrap.attr('data-show_if', show_if);

			$wrap.addClass(['disabled', 'readonly', 'hidden'].filter(v => this.hasClass(v)));
		}

		return this.removeAttr('data-value data-options data-custom');
	};

	$.fn.wpjam_field.selector	= 'input[data-type], select[data-type], textarea[data-type], fieldset[data-type]';

	$.fn.wpjam_show_if = function(...args){
		if(args.length > 1){
			return this.wpjam_data({show_if: _.object(['key', ...(args.length > 2 ? ['compare'] : []), 'value'], args)});
		}

		let show_if	= this.data('show_if');

		if(!args.length){
			let $fields	= this.closest('form').find('[class*="field-key-"]');

			let key	= show_if ? show_if.key : this.data('filter_key');
			let sk	= show_if ? show_if.current?.includes('__') && show_if.current.split('__').slice(0,-1).concat(key).join('__') : '';
			let sib	= sk && $fields.wpjam_filter($el=> $el.hasClass('field-key-'+sk))[0];
			let dep	= sib || $fields.wpjam_filter($el=> $el.hasClass('field-key-'+key))[0] || $('[class*="field-key-"]').wpjam_filter($el=> $el.hasClass('field-key-'+key))[0] || $('#'+key)[0];

			if(dep){
				let $el	= $(dep).wpjam_control();

				this.addClass('dep-on-'+($el.data('dep-id') || $el.attr('data-dep-id', 'dep-'+$.guid++).data('dep-id')));

				if(sib){
					this.data('show_if', {...show_if, key: sk});
				}else{
					sk && this.wpjam_show_if($el.wpjam_val());
				}
			}

			return this;
		}

		let val		= args[0];
		let show	= show_if ? (val === null ? false : wpjam.compare(val, show_if)) : null;

		show_if && this.add(this.nextUntil(':not(br, .after, p.description)')).add(this.prev('.before')).toggleClass('hidden', !show).prop('hidden', !show);

		if(this.is('option')){
			show_if && this.prop('disabled', !show).is(':selected') && !show && this.closest('select').prop('selectedIndex', 0).wpjam_depend();
		}else{
			(this.is(':input') ? this : this.find(':input')).wpjam_each($el => {
				show_if && ($el.closest('.disabled')[0] || $el.prop('disabled', !show));

				if($el.is(this) || $el.parent().is(this)){
					let {filter_key: fk, query_args: qv}	= $el.data() || {};

					if(fk && qv && (!_.has(qv, fk) || (!$el.is('.hidden[hidden]') && val !== null && qv[fk] !== val))){
						$el.data('query_args', {...qv, [fk] : val ?? ''});

						if(_.has(qv, fk)){
							if($el.is('select')){
								return $el.empty().wpjam_query().then(items => (items.length ? $el.wpjam_options(items) : $el.addClass('hidden').prop('hidden', true)).wpjam_depend());
							}

							$el.is('input') && $el.val('').wpjam_label();
						}
					}
				}

				return $el.wpjam_depend();
			});
		}

		return this;
	};

	$.fn.wpjam_show_if.selector	= '[data-show_if], [data-filter_key]';

	$.fn.wpjam_data_type = function(){
		let $mu		= this.closest('.mu-text');
		let $hidden	= !$mu[0] && this.data('filterable') && $('<input>',{type: 'hidden', name: this.attr('name'), value: this.val()}).insertAfter(this.removeAttr('name'));

		if(!this.hasClass('mix-tag')){
			this.data('label') && ($hidden ? this.val(this.data('label')) : this.wpjam_label());
		}

		return this.autocomplete({
			minLength:	0,
			delay: 400,
			source: (request, response)=> {
				let items	= this.data('items');

				if(items){
					let term	= request.term.toLowerCase();
					let exclude	= $mu.wpjam_schema('uniqueItems') ? $mu.wpjam_val().map(String) : [];

					response(_.filter(items, item => {
						let label	= String(item.label).toLowerCase();
						let value	= String(item.value);

						if(exclude.includes(value)){
							return false;
						}

						return !term || label.includes(term) || value.toLowerCase().includes(term);
					}));
				}else{
					this.wpjam_query(request.term).then(items => response(items));
				}
			},
			search: (e, ui)=> {
				if(!this.val() && _.isMatch(e.originalEvent, {type: 'keydown', key: 'Backspace'})){
					return false;
				}
			},
			select: (e, ui)=> {
				if(this.hasClass('mix-tag')){
					e.preventDefault();
					this.wpjam_mix_tag('add', ui.item);

					return false;
				}else if($hidden){
					this.val(ui.item.label);
					$hidden.val(ui.item.value);
				}else{
					ui.item && this.val(ui.item.value).data('label', ui.item.label).wpjam_label();
				}
			},
			change: (e, ui)=> {
				this.trigger('change.wpjam');
			}
		}).on('click', (e)=> {
			this.autocomplete('search');
		}).on('keydown', (e)=> {
			!this.val() && e.key === 'Backspace' && this.autocomplete('close');
		}).on('input', (e)=>{
			$hidden && $hidden.val(this.val());
		});
	};

	$.fn.wpjam_data_type.selector	= 'input[data-data_type][data-query_args], input[data-items]';

	$.fn.wpjam_depend = function(){
		let $el	= this.wpjam_control();
		let val	= $el.wpjam_val();
		let id	= $el.data('dep-id');

		id && $('.dep-on-'+id).wpjam_each($el => $el.wpjam_show_if(val));
	};

	$.fn.wpjam_depend.selector	= '[data-dep-id]';
	$.fn.wpjam_depend.events	= [{name: 'change', selector: ':input[data-dep-id], [data-dep-id] :input'}];

	$.fn.wpjam_action = function(e){
		let type	= this.is('#wpjam_option') ? 'option' : (this.is('#wpjam_form, .wpjam-button') ? 'page' : 'list-table');
		let data	= this.data();
		let $form, $btn, title;

		if(this.is('form')){
			$form	= this;
			$btn	= $(e.originalEvent.submitter);
			title	= $btn.val();

			if((type == 'option' && $btn.attr('name') === 'reset') ? !confirm('确定要'+title+'吗?') : !this.wpjam_validate()){
				return false;
			}

			$btn.is('body') || $btn.after(wpjam.spinner);
		}else{
			$form	= this.closest('form');
			title	= data.page_title || this.attr('title') || data.title;

			if(data.confirm && (data.action == 'delete' ? !showNotice.warn() : !confirm('确定要'+title+'吗?'))){
				return false;
			}
		}

		let indeterminate	= $form.find('input[type="checkbox"]:indeterminate').toArray().map(cb => `${encodeURIComponent(cb.name)}=${encodeURIComponent(cb.value)}`).join('&');

		return wpjam.action(type, {
			...(type === 'page' && {page_action: data.action}),
			...(type === 'list-table' && {list_action: data.action, ..._.pick(data, ['bulk', 'id', 'ids'])}),
			...($btn ? {
				action_type:	'submit',
				submit:			$btn.attr('name'),
				data:			$form.serialize(),
				defaults:		data.data || {},
				$btn
			} : {
				action_type:	data.direct ? 'direct' : 'form',
				data:			data.data || {},
				form_data:		$.param(wpjam.parse_params($form.serialize(), true))
			}),
			page_title:		title,
			_ajax_nonce:	data.nonce,
			indeterminate
		}) && false;
	}

	$.fn.wpjam_action.events	= [
		{name: 'click', selector: '.wpjam-button, .list-table-action'},
		{name: 'submit', selector: '#wpjam_form, #wpjam_option, #list_table_action_form'},
	];

	$.fn.wpjam_mix_tag = function(e, ...args){
		let is_e	= e ? _.isObject(e) : false;
		let action	= is_e ? (e.data.action || e.type) : e;

		if(action){
			if($(e.target).closest('.query-label')[0]){
				return action == 'click' ? false : this;
			}

			if(action == 'keydown'){
				if(e.key === 'Enter'){
					e.preventDefault();
				}
			}

			let $field, $editor, $hidden;

			if(this.hasClass('mix-tag-editor')){
				$editor	= this;
				$hidden	= this.prev('input[type=hidden]');
				$field	= $hidden.prev('input');
			}else{
				$field	= this;
				$hidden	= this.next('input[type=hidden]');
				$editor	= $hidden.next('.mix-tag-editor');
			}

			let sel	= window.getSelection();
			let range, node, word;

			if(sel.rangeCount){
				range	= sel.getRangeAt(0);
				node	= range.startContainer;

				if(node){
					if($editor[0].contains(node)){
						$editor.data('range', range);
					}else{
						range	= $editor.data('range');
						node	= range ? range.startContainer : null;
					}
				}

				if(node && node.nodeType === Node.TEXT_NODE){
					let sep	= [...($field.data('sep') || []), ' '];
					let i	= range.startOffset - 1;

					while(i >= 0 && !sep.includes(node.textContent[i])){
						i--;
					}

					word = node.textContent.substring(i + 1, range.startOffset).trim();
				}
			}

			if(action == 'add'){
				let $tag	= $('<span>', {class:'query-label', contenteditable:'false', 'data-value':args[0].value, text:args[0].label});
				let blank	= document.createTextNode(' ');

				if(range && node && $editor[0].contains(node)){
					if(word){
						range.setStart(node, range.startOffset - word.length);
						range.deleteContents();
					}

					range.insertNode($tag[0]);
					range.setStartAfter($tag[0]);
					$tag.after(blank);
					range.setStartAfter(blank);
					range.collapse(true);
				}else{
					$editor.append($tag, blank);
					range = document.createRange();
					range.setStartAfter(blank);
					range.collapse(true);
				}

				$editor.trigger('focus');

				sel.removeAllRanges();
				sel.addRange(range);
			}else{
				$field.autocomplete('option', {appendTo: $editor.parent(), position: {my: 'left top',  at: 'left bottom', of: e}});
				$field.val(word).autocomplete('search', word);

				if(action == 'click'){
					return false;
				}
			}

			let parts = [];

			$editor.contents().each(function(){
				if(this.nodeType === Node.TEXT_NODE){
					parts.push(this.textContent);
				}else if(this.nodeType === Node.ELEMENT_NODE && $(this).hasClass('query-label')){
					parts.push($(this).data('value'));
				}
			});

			return $hidden.val(parts.join(' '));
		}

		let $hidden	= $('<input>', {type: 'hidden', name: this.attr('name'), value: this.val()}).insertAfter(this.removeAttr('name'));
		let $editor	= $('<div>', {class: 'mix-tag-editor', contenteditable: 'true'}).insertAfter($hidden);
		let value	= this.data('value');

		value && value.forEach(item => {
			if(typeof item === 'object'){
				$('<span>', {class:'query-label', contenteditable:'false', 'data-value':item.value, text:item.label}).appendTo($editor);
			}else{
				$editor.append(document.createTextNode(item));
			}
		});

		return this;
	};

	$.fn.wpjam_mix_tag.selector = 'input.mix-tag[data-items], input.mix-tag[data-data_type]';
	$.fn.wpjam_mix_tag.events	= [
		{name: 'input',		selector: '.mix-tag-editor'},
		{name: 'click',		selector: '.mix-tag-editor'},
		{name: 'keydown',	selector: '.mix-tag-editor'}
	];

	$.fn.wpjam_mu = function(e, ...args){
		let is_e	= e ? _.isObject(e) : false;
		let action	= is_e ? (e.data.action || e.type) : e;
		let $mu		= this.closest('.mu');
		let type	= $mu.data('type').substring(3);

		if(action == 'new_item'){
			if($mu.wpjam_mu('remaining') === 0){
				alert('最多支持'+$mu.wpjam_schema('maxItems')+'个');

				is_e && e.type === 'autocompleteselect' && (args[0].item = '');
				return false;
			}

			if(['img', 'image', 'file'].includes(type)){
				$mu.wpjam_media(value => $mu.wpjam_mu('add_item', value));
			}else{
				let $items	= $mu.children();

				if($items.length >= 2 && !$items.eq(-2).wpjam_mu('validate')){
					return false;
				}

				$mu.wpjam_mu('add_item');
			}

			if($mu.wpjam_schema('uniqueItems')){
				let value	= $mu.wpjam_val();

				if(value && new Set(value).size !== value.length){
					alert('不允许重复');
				}
			}

			return is_e ? false : true;
		}else if(action == 'add_item'){
			let $tmpl	= $mu.children().last();
			let $new	= $tmpl.clone().find('.new-item, span.query-label').remove().end().insertBefore($tmpl);

			let {value, label, url}	= _.isObject(args[0]) ? args[0] : {value: args[0]};

			if(['img', 'image', 'file'].includes(type)){
				type == 'img' && url && $new.prepend($('<img>', {src: url+$new.find('input').data('thumb_args'), 'data-preview':url}));

				$new.find('input').val(value);
			}else if(type == 'text'){
				if(value){
					$new.find(':input').val(value).data(label ? {label} : {}).wpjam_label();
				}else{
					$tmpl.find(':input').is(':visible') && $new.insertAfter($tmpl).find(':input').val('').after($tmpl.find('.new-item'));
				}
			}else if(type == 'fields'){
				$new.wpjam_mu('template').prevAll().wpjam_each($el => $el.wpjam_mu('tag_label'));
			}

			_.isUndefined(value) && $new.wpjam_mu('focus');

			$mu.wpjam_mu('remaining');

			return $new.wpjam_init();
		}else if(action == 'del_item'){
			return this.closest('.mu-item').wpjam_remove(()=> $mu.wpjam_mu('remaining')), false;
		}else if(action == 'remaining'){
			let max	= $mu.wpjam_schema('maxItems');

			if(max){
				let remaining	= Math.max(0, max - ($mu.children().length - (['img', 'fields', 'text'].includes(type) ? 1 : 0)));

				$mu.attr('data-remaining', remaining);

				return remaining;
			}
		}else if(action == 'focus'){
			return this.find(':input:visible').first().focus().select();
		}else if(action == 'validate'){
			return this.find(':input').toArray().every(el => el.checkValidity() || (el.reportValidity(), false));
		}else if(action == 'keydown'){
			let $item	= this.closest('.mu-item');

			if(type == 'text'){
				if(this.hasClass('tag-input')){
					let del		= e.key === 'Backspace' && !this.val();
					let timer	= $mu.wpjam_timer(!del);

					del && (timer ? $item.prev().wpjam_mu('del_item') : $item.prev().fadeOut(300).fadeIn(200));
				}

				if(e.key === 'Enter'){
					if(this.val() && !this.data('data_type')){
						if($mu.wpjam_mu('new_item')){
							this.wpjam_label();

							$(document.activeElement).closest('.mu-item').insertAfter($item).wpjam_mu('focus');
						}else{
							this.hasClass('tag-input') && this.val('');
						}
					}

					return false;
				}
			}else{
				if(e.key === 'Enter'){
					let $inputs = $item.find(':input:visible');
					let $next	= $inputs.eq($inputs.index(this)+1);

					if($next[0]){
						$next.focus().select();
					}else if($mu.data('tag_label')){
						if($item.is($mu.children().eq(-2))){
							$mu.wpjam_mu('new_item');
						}else{
							$item.wpjam_mu('validate') && $item.wpjam_mu('tag_label');
						}
					}

					return false;
				}
			}
		}else if(action == 'tag_label'){
			let label	= $mu.data('tag_label');

			if(label && !this.has('template, span.tag-label')[0]){
				let prefix	= this.find(':input').first().attr('name');

				prefix	= prefix.endsWith('[]') ? prefix.slice(0, -2) : prefix;
				prefix	= prefix.substring(0, prefix.lastIndexOf('['));
				label	= label.replace(/\${(.*?)}/g, (match, name)=> {
					let $field	= this.find(':input').wpjam_filter('name', prefix+'['+name+']');

					return _.escape($field.is('select') ? $field.find('option:selected').text().trim() : $field.val());
				});

				$('<span class="tag-label">'+label+'</span>').append(this.find('.del-item').clone()).prependTo(this).on('dblclick', (e)=>$(e.target).remove());
			}
		}else if(action == 'template'){
			return this.find('template').replaceWith((_, html)=> html.replace(/\$\{i\}/g, $mu.data('i', ($mu.data('i') || 0)+ 1).data('i'))).end();
		}

		if(e){
			return;
		}

		$mu.children().addClass('mu-item');

		if(type == 'fields'){
			$mu.children().not(':last-child').wpjam_each($el => $el.wpjam_mu('template').wpjam_init());
		}else{
			_.each($mu.data('value'), v => $mu.wpjam_mu('add_item', v));
		}

		let sortable	= $mu.removeAttr('data-value').is('.sortable') && !$mu.closest('.disabled, .readonly')[0];
		let $tag_input	= type == 'text' ? $mu.find('input.tag-input') : $();

		if($tag_input[0]){
			if(!($tag_input.attr('class') || '').includes('-text')){
				$tag_input.addClass('medium-text');
			}

			$mu.addClass('mu-tag-input').attr('data-validation', true).on('validate.wpjam', ()=> $mu.find('input:visible').val(''));
		}else{
			let dir	= $mu.data('direction') || (type == 'img' || $mu.data('tag_label') ? 'row' : 'column');
			let row	= dir == 'row';

			$mu.addClass('direction-'+dir).find('> .mu-item').wpjam_each($el => $el.append([
				$el.is(':last-child') && '<a class="new-item button">'+(type == 'img' ? '' : $mu.data('button_text'))+'</a>',
				'<a class="del-item'+(type == 'img' ? ' del-icon' : '')+(row ? '' : ' button')+'">'+(row ? '': '删除')+'</a>',
				sortable && type != 'img' && '<span class="move-item"></span>',
			]));

			['text', 'fields'].includes(type) && row && $mu.wpjam_mu('remaining') !== 0 && $mu.wpjam_mu('add_item', '');
		}

		sortable && $mu.sortable({cursor: 'move', items: '.mu-item:not(:last-child)'});

		return this;
	};

	$.fn.wpjam_mu.selector	= '.mu';
	$.fn.wpjam_mu.events	= [
		{name: 'autocompleteselect',	selector: '.mu-text input',	action: 'new_item'},
		{name: 'click',		selector: '.mu .new-item',	action: 'new_item'},
		{name: 'click',		selector: '.mu .del-item',	action: 'del_item'},
		{name: 'keydown',	selector: '.mu-text input, .mu-fields input, .mu-fields select'}
	];

	$.fn.wpjam_lightbox = function(e){
		$('dialog.wpjam-lightbox').remove();

		let src	= this.data('preview') || this.attr('href');

		if(!src){
			return e ? false : this;
		}

		let rel		= this.attr('rel');
		let $btn	= $('<button type="button" class="del-icon del-item"></button>');
		let $modal	= $('<dialog class="wpjam-lightbox"></dialog>').append([$btn.one('click', ()=> $modal.remove()), $('<img>', {src})]).appendTo($('body'));
		let images	= rel ? $('[rel]').wpjam_filter('rel', rel).toArray().map(el => $(el).data('preview') || el.href) : [];
		let length	= images.length;

		$modal[0].showModal();

		if(length > 1){
			let index	= images.indexOf(src);

			$modal.wrapInner('<div>').prepend($('<a>', {rel, 'data-preview':images.at((index - 1 + length) % length)})).append($('<a>', {rel, 'data-preview':images.at((index + 1) % length)}));
		}

		return e ? false : this;
	}

	$.fn.wpjam_lightbox.events	= [{name: 'click',	selector: '[data-preview], a.lightbox'}];

	$.fn.wpjam_tooltip = function(e){
		let action	= e?.type;
		let $tip	= $('div.wpjam-tooltip');

		if(action === 'mouseenter'){
			$tip	= ($tip[0] ? $tip : $('<div>', {popover:'manual', class:'wpjam-tooltip'})).stop(true).fadeIn(100);

			if(this.is('.preview')){
				$tip.empty().append($('<img>', {src:this.find('img:visible').attr('src')}));
			}else{
				$tip.html(this.data('description') || this.data('tooltip'));
			}

			$tip.appendTo(this)[0].showPopover();
		}else if(action === 'mouseleave'){
			$tip.fadeOut(300);
		}

		return this;
	};

	$.fn.wpjam_tooltip.selector	= '[data-tooltip], [data-description], .image-radio.preview';
	$.fn.wpjam_tooltip.events	= [{name: 'mouseenter'}, {name: 'mouseleave'}];

	$.fn.wpjam_modal = function(e){
		if(this.hasClass('notice-dismiss')){
			return this.prev('.delete-notice').trigger('click');
		}

		let $modal	= e ? $('#'+this.data('modal_id')) : this;
		let $dialog	= wpjam.dialog($modal.html(), $modal.data('title'), $modal.data('width'));

		e || $dialog.one('wpjam:dialog:closed', ()=> this.find('.delete-notice').trigger('click').end().remove());

		return e ? false : this;
	}

	$.fn.wpjam_modal.selector	= '.notice-modal:first';
	$.fn.wpjam_modal.events		= [{name: 'click',	selector: '.show-modal, .is-dismissible .notice-dismiss'}];

	$.fn.wpjam_date_span = function(e){
		let $form	= this.closest('form');
		let start	= $form.find('[name="start_date"]').val();
		let end		= $form.find('[name="end_date"]').val();
		let days	= (Date.parse(end)-Date.parse(start))/86400000+1;

		if(e && days < 1){
			wpjam.notice('开始日期不能大于结束日期', 'error');

			return this;
		}

		let $format	= $form.find('select[name="date_format"]');

		if(!$format[0]){
			return this;
		}

		$format.find('option').wpjam_each($option => {
			$option.text((_, label)=> label.startsWith('按') ? label : '按'+label);

			if(days >= 1){
				let {min_days = 0, max_days = Infinity}	= $option.data();
				let hidden	= days < min_days || days > max_days;

				$option.prop({hidden, disabled: hidden});
			}
		});

		if(days >= 1 && $format.find('option:selected').prop('disabled')){
			$format.val('%Y-%m-%d');
		}

		return this;
	};

	$.fn.wpjam_date_span.selector	= 'select[name="date_format"]';
	$.fn.wpjam_date_span.events		= [{name: 'change', selector: '[name="start_date"], [name="end_date"]'}];

	$.fn.wpjam_chart = function (){
		if(this.closest('.tab').is(':hidden')){
			return;
		}

		const {type, data, options = {}}	= this.data('chart');

		if(options.plugins?.tooltip?.multiLabel){
			options.plugins.tooltip.callbacks	= {
				title:	()=> '',
				label:	({dataIndex, datasetIndex, formattedValue})=> (data.labels[dataIndex]?.[datasetIndex] ?? '')+'：'+formattedValue,
				...options.plugins.tooltip.callbacks
			};
		}

		new Chart(this.css('aspect-ratio', options.aspectRatio)[0], {type, data, options, plugins: [{
			id: 'xLabel',
			afterDraw(chart, args, label){
				const x		= chart.scales.x;
				const tick	= x?.isHorizontal() && x.options.display !== false && x.options.ticks.display ? x.getLabelItems()[0] : null;

				if(label.text && tick){
					Chart.helpers.renderText(chart.ctx, label.text, 0, tick.textOffset, tick.font, {
						...tick.options,
						translation:	[x.left-26, tick.options.translation[1]],
					});	
				}
			}
		}]});

		this.removeAttr('data-chart');
	};

	$.fn.wpjam_chart.selector	= 'canvas[data-chart]';

	$.fn.wpjam_format = function(data){
		if(data){
			let value	= this.text();
			let number	= Number(value);

			if(value !== '' && !isNaN(number)){
				_.some(data.conditional_styles, rule => wpjam.compare(number, rule) && this.css(_.reduce({
					bold: {'font-weight': 'bold'},
					strikethrough: {'text-decoration': 'line-through'},
					color: '',
					'background-color': ''
				}, (acc, prop, key)=> rule[key] ? {...acc, ...(prop || _.pick(rule, key))} : acc, {})));

				if(data.format || data.precision){
					if(data.format == '%'){
						number	= parseFloat((number*100).toFixed(data.precision || 2))+'%';
					}else{
						number	= data.precision ? parseFloat(number.toFixed(data.precision)) : number;
						number	= data.format == ',' ? number.toLocaleString() : number;
					}

					return this.text(number).attr('value', value);
				}	
			}
		}else{
			data	= _.pick(this.data(), ['format', 'precision', 'conditional_styles']);

			if(this.is('th') || (this.is('i') && this.closest('th')[0])){
				let index	= (this.is('th') ? this : this.closest('th')).index();

				this.closest('table').find('tbody tr').wpjam_each($tr => $tr.children('td, th').eq(index).wpjam_each($td => $td.wpjam_format(
					$tr.hasClass('avg-row') && !data.precision ? {...data, precision: 2} : data
				)));
			}else{
				this.wpjam_format(this.closest('tr').hasClass('avg-row') && !data.precision ? {...data, precision: 2} : data)
			}
		}

		return this;
	};

	$.fn.wpjam_format.selector	= '[data-format], [data-precision], [data-conditional_styles], .avg-row td';

	$.fn.wpjam_tabs = function(hash){
		hash	= window.location.hash = hash || window.location.hash;

		let $tabs	= this.find('.tab').prop('hidden', true);
		let $tab	= $(hash && hash.charAt(0) === '#' && $tabs.wpjam_filter('id', hash.substring(1))[0] || $tabs[0]).prop('hidden', false);

		this.find('.nav-tab').removeClass('nav-tab-active').attr('aria-selected', 'false').eq($tabs.index($tab)).addClass('nav-tab-active').attr('aria-selected', 'true');

		$tab.find('[data-chart]').wpjam_each($el => $el.wpjam_chart());
	};

	window.wpjam = {
		...wpjam_page_setting,
		spinner: '<span class="spinner is-active"></span>',

		init: function(){
			if(list_table){
				list_table.$form = $('form:has(.wp-list-table)').attr('novalidate', 'novalidate');
			}

			this.page_title_action && $('.wp-heading-inline:visible').last().wpjam_place(this.page_title_action, 'a.page-title-action', 'after');

			$('a[href*="/wp-admin/page="]').attr('href', (_, v)=> v.replace('/wp-admin/page=', 'admin/admin.php?page='));

			_.each(this.query_url, pair => $('a[href]').wpjam_filter('href', pair[0]).attr('href', pair[1]));

			$(window).on('popstate', e => e.originalEvent.state?.params && this.load(e.originalEvent.state.params));
			$(window).on('hashchange load', ()=> $('.tabs').wpjam_each($el => $el.wpjam_tabs()));

			$(document).on('heartbeat-send', (e, data)=> this.query_data && $.extend(data, this.query_data));
			$(document).on('widget-updated', (e, widget)=> widget.wpjam_init());
			$(document).on('mousemove', (e)=> $('html').css({
				'--wpjam-left':	(e.clientX+(e.clientX + 300 > window.innerWidth ? -305 : 5))+'px',
				'--wpjam-top':	(e.clientY+(e.clientY + 220 > window.innerHeight ? -225 : 5))+'px'
			}));

			this.load();

			$('body').wpjam_init();
		},

		load: function(params){
			if(params){
				this.dialog('close');
				this.params	= params;
			}

			this.params	= _.omit(this.params, 'page_title');

			let args	= {...this.params, action_type: 'form'};

			if(list_table){
				if(!params){
					let result	= list_table.load();

					if(result){
						this.notice(result.notice);

						if(result.args){
							return list_table.action({action_type: 'query_items', data: result.args});
						}
					}else if(list_table.async){
						return list_table.query(null, false).then(()=> {
							if(args.list_action){
								return list_table.action(args);
							}else if(args.page_action){
								return this.action('page', args);
							}
						});
					}
				}

				if(args.list_action){
					return list_table.action(args);
				}

				if(params){
					return list_table.query(params);
				}
			}

			if(args.page_action){
				return this.action('page', args);
			}

			this.plugin_page && this.state('replace');
		},

		state: function(action='push'){
			let url	= new URL(this.admin_url);

			if(!_.isEmpty(this.params) || this.query_data){
				url.search	= '?'+$.param(_.extend(
					this.parse_params(url.search),
					this.query_data,
					_.omit(this.params, (v, k)=> v == null || (k == 'paged' && v <= 1))
				));
			}

			url	= url.toString()+(window.location.hash || '');

			$('input[name="_wp_http_referer"]').val(url);

			if(action != 'push' || window.location.href != url){
				window.history[(action == 'push' ? 'pushState' : 'replaceState')]({params: this.params}, null, url);
			}
		},

		notice: function(notice, type){
			if(_.isObject(notice)){
				type	= notice.type;
				notice	= notice.message;
			}

			if(notice){
				let $dialog	= this.dialog();

				$('<div class="notice notice-'+(type || 'success')+' is-replaceable is-dismissible"><p><strong>'+notice+'</strong></p></div>').wpjam_placeTo($dialog[0] ? $dialog.find('.content') : $('.wp-header-end').last(), '.notice.is-replaceable', $dialog[0] ? 'prepend' : 'before').wpjam_scroll();

				$(document).trigger('wp-notice-added');
			}
		},

		dialog: function(...args){
			let id	= 'wpjam_dialog';

			if(!args.length){
				return $('#'+id+'[open]');
			}

			let $dialog	= $('#'+id);

			if(args[0] === 'close'){
				return $dialog[0]?.close();
			}

			if(args[0] === 'show'){
				if($dialog[0] && !$dialog[0].open){
					$dialog[0].returnValue = '';
					$dialog[0].showModal();
				}

				return;
			}

			let [data, ...rest]	= args;

			data	= _.isObject(data) ? data : {..._.object(['page_title', 'width'], rest), data};

			if(!$dialog[0]){
				$dialog	= $('<dialog id="'+id+'" class="wpjam-dialog"><div class="title"><h2></h2><button type="button" commandfor="'+id+'" command="close"></button></div><div class="content"></div></dialog>').appendTo('body');

				this.dialog.observer	= new MutationObserver(()=> $('body').hasClass('modal-open') ? $dialog[0].close('temp') : this.dialog('show'));

				this.dialog.observe	= ()=> this.dialog.observer.observe(document.body, {attributes: true, attributeFilter: ['class']});

				$dialog.on('close', ()=> {
					if($dialog[0].returnValue != 'temp'){
						this.dialog.observer.disconnect();

						$dialog.trigger('wpjam:dialog:closed');
					}
				}).on('click', 'button[command="close"]', ()=> $dialog[0].close());
			}

			$dialog.css('width', (data.width || 700)+'px').find('h2').text(data.page_title || '').end().find('.content').html(data.form || data.data || '');

			$dialog[0].showModal();
			this.dialog.observe();

			$dialog.trigger('wpjam:dialog:opened');

			return $dialog;
		},

		post: function(args){
			return $.ajax({
				url:		ajaxurl,
				method:		'POST',
				data:		args,
				dataType:	'json',
				headers:	{'Accept': 'application/json'},
				error:		function(xhr, status, error){}
			});
		},

		action:  Object.assign(function(type, args){
			let action	= this.action[type];

			if(action?.before?.(args) === false){
				return false;
			}

			let $query	= type === 'list-table' && args.action_type === 'query_items' ? action.$form : null;
			let next	= false;

			$query?.prop('inert', true);

			if(args.state){
				_.extend(this.params, _.pick(args, args.state));

				$('body').one('wpjam:dialog:closed', ()=> {
					this.params	= _.omit(this.params, args.state);
					this.state();
				});
			}

			args.$btn && args.$btn.prop('disabled', true);

			$('.spinner.is-active')[0] || $('<div class="wpjam-loading"><img src="'+this.loading+'" /></div>').appendTo('body').show();

			let result	= this.post({..._.omit(args, ['$btn', 'state']), action: 'wpjam-'+type+'-action'}).then(data => {
				next	= !data.errcode && data.args;

				if(data.errcode){
					this.notice((args.page_title ? args.page_title+'失败：' : '')+(data.errmsg || ''), 'error');
				}else{
					data.params && _.extend(this.params, data.params);

					let $dialog	= this.dialog();
					let dismiss	= $dialog[0] && data.dismiss;

					if(data.type == 'form'){
						!data.form && !data.data && alert('服务端未返回表单数据');

						this.dialog(data);
					}else if(data.type == 'append'){
						if(!$dialog[0] && data.list_action){
							this.dialog(data);
						}else{
							$('<div class="card wrap-text">'+data.data+'</div>').wpjam_placeTo($dialog[0] ? $dialog.find('.content') : $('div.wrap'), '.response.card').hide().fadeIn(400).wpjam_scroll();
						}
					}else if(data.type == 'redirect'){
						$('body').one(dismiss ? 'wpjam:dialog:closed' : type+'_action_success', ()=> {
							let url	= data.url ? data.url.replace('admin/page=', 'admin/admin.php?page=') : (_.isObject(data.args) ? wpjam.admin_url+(wpjam.admin_url.includes('?') ? '&' : '?')+$.param(data.args) : null);
							url ? window.open(url, data.target) : window.location.reload();
						});
					}

					action?.response?.(data, args);

					dismiss && $dialog[0].close();

					this.state();

					$('body').wpjam_init().trigger(type+'_action_success', data);
				}
			}, xhr => {
				this.notice(xhr.responseJSON?.errmsg || '请求失败，请稍后重试。', 'error');

				throw xhr;
			});

			let cleanup	= ()=> {
				args.$btn && args.$btn.prop('disabled', false);

				next || $query?.prop('inert', false);

				$('.spinner.is-active, .wpjam-loading').remove();
			};

			result	= result.finally ? result.finally(cleanup) : result.always(cleanup);

			result.then(null, ()=>{});

			return result;
		}, {
			page: {
				before: function(args){
					if(args.action_type == 'form'){
						args.state	= ['page_action', 'data'];
					}
				},

				response: function(data, args){
					if(!['form', 'append', 'redirect'].includes(data.type)){
						data.args && setTimeout(()=> wpjam.action('page', {...args, data: data.args}), 400);

						args.action_type == 'submit' && data.form && $('#wpjam_form').html(data.form);

						wpjam.notice(data.notice || args.page_title+'成功');
					}

					data.page_action	= args.page_action;
					data.action_type	= data.page_action_type	= args.action_type;
				}
			},

			option: {
				response: function(data){
					data.type == 'save' && wpjam.notice(data.notice);
				}
			}
		}),

		with_page: function(args){
			let left_key	= args.action_type != 'query_items' && this.left_key;

			if(this.query_data || left_key){
				let type	= args.data ? typeof args.data : 'string';
				let data	= type == 'object' ? args.data : (args.data ? this.parse_params(args.data) : {});

				_.each(this.query_data, (v, k)=> {
					if(_.has(data, k)){
						this.query_data[k]	= data[k];
					}else{
						data[k]	= v;
					}
				});

				if(left_key){
					data[left_key]	= wpjam.params[left_key];
				}

				if(type == 'string'){
					args.data	= $.param(data);
				}
			}

			return _.extend(args, _.pick(this, ['screen_id', 'plugin_page', 'current_tab', 'builtin_page', 'post_type', 'taxonomy']));
		},

		parse_params: function(params, clean){
			if(_.isString(params)){
				let obj	= {};
				let decode	= v => {
					try{
						return decodeURIComponent(v);
					}catch(e){
						return v;
					}
				};

				params	= params && params.replace(/^\?|\+/g, ' ').trim();

				params && params.split('&').forEach(v => {
					let pos		= v.indexOf('=');
					let key		= decode(pos < 0 ? v : v.slice(0, pos));
					let val		= pos < 0 ? '' : decode(v.slice(pos + 1));
					let keys	= key.split('][');

					if(keys[0].includes('[') && _.last(keys).endsWith(']')){
						keys	= keys.shift().split('[').concat(keys);
						keys	= [...keys.slice(0, -1), keys.pop().slice(0, -1)];
					}else{
						keys	= [key];
					}

					if(keys.some(k => ['__proto__', 'constructor', 'prototype'].includes(k))){
						return;
					}

					keys.reduce((cur, k, i)=> {
						k	= (k === '') ? cur.length : k;

						if(i < keys.length - 1){
							if(!_.has(cur, k) || !_.isObject(cur[k])){
								cur[k]	= isNaN(Number(keys[i + 1])) ? {} : [];
							}
						}else{
							cur[k]	= val;
						}

						return cur[k];
					}, obj);
				});

				params	= obj;
			}

			return clean ? _.omit(params, _.union(
				['_wp_http_referer', '_wpnonce', 'action', 'action2'],
				this.query_data ? Object.keys(this.query_data) : [],
				this.builtin_page ? ['post_type', 'taxonomy'] : ['page', 'tab']
			)) : params;
		},

		try_number: function(v){
			return (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v))) ? Number(v) : v;
		},

		aggregates: {
			count: v => v.length,
			max: v => Math.max(...v),
			min: v => Math.min(...v),
			sum: v => v.reduce((sum, n)=> sum+Number(n), 0),
			avg: v => wpjam.aggregates.sum(v)/v.length
		},

		compare: function(a, compare, b){
			let cmp	= compare;

			if(_.isObject(compare)){
				b	= compare.value;
				cmp	= compare.compare;

				if(_.isArray(a) && compare.aggregate){
					if(!_.has(wpjam.aggregates, compare.aggregate)){
						return false;
					}

					a	= wpjam.aggregates[compare.aggregate](a);
				}
			}

			if(_.isArray(a) || (_.isObject(compare) && compare.swap)){
				[a, b]	= [b, a];
			}

			if(cmp){
				cmp	= cmp.toUpperCase();

				let antonym	= {
					'!=': '=',
					'<=': '>',
					'>=': '<',
					'NOT IN': 'IN',
					'NOT BETWEEN': 'BETWEEN'
				}[cmp];

				if(antonym){
					return !wpjam.compare(a, antonym, b);
				}
			}else{
				cmp	= _.isArray(b) ? 'IN' : '=';
			}

			if(cmp === 'IN' || cmp === 'BETWEEN'){
				b	= _.isArray(b) ? b : (_.isString(b) ? b.split(/[\s,]+/) : [b]);
			}else{
				b	= _.isString(b) ? b.trim() : b;
			}

			switch(cmp){
				case '=': return a == b;
				case '>': return a > b;
				case '<': return a < b;
				case 'IN': return b.some(v => a == v);
				case 'BETWEEN': return wpjam.try_number(a) >= wpjam.try_number(b[0]) && wpjam.try_number(a) <= wpjam.try_number(b[1]);
				default: return false;
			}
		},

		enhance: function(func, callback, when){
			return function(...args){
				when == 'before' && callback.apply(this, args);

				let result	= func.call(this, ...args);

				when != 'before' && callback.apply(this, args);

				return result;
			};
		},

		delegate: function(selector, sub){
			let $sel	= $(selector);

			_.each($._data($sel.get(0), 'events'), (list, type)=> {
				_.each(list, (event)=> {
					let sel	= event?.selector;

					if(event?.handler && (!sel || !sub || sel == sub)){
						$('body').on(type, sel ? selector+' '+sel : selector, event.handler);
						$sel.off(type, sel || event.handler, sel && event.handler);
					}
				});
			});
		}
	};

	window.list_table = wpjam.list_table && {
		...wpjam.list_table,

		load: function(data){
			data && data.setting && _.extend(list_table, data.setting);

			this.table(data);
			this.views(data);
			this.left(data);

			$('input[name="post_status"]').val(wpjam.params.post_status || 'all');

			let $end	= $('.wp-header-end').last();

			this.subtitle	&& $end.wpjam_place('<span class="subtitle">'+this.subtitle+'</span>', 'span.subtitle', 'before');
			this.summary	&& $end.wpjam_place('<div class="summary">'+this.summary+'</div>', 'div.summary', 'after');

			if(this.search){
				if(this.search.box){
					$('#list_table_form').wpjam_place(this.search.box, 'p.search-box', 'prepend');
				}else{
					$('p.search-box input[type="search"]').val(this.search.term);
				}

				this.search.columns && $('p.search-box').wpjam_place(this.search.columns, '#search_columns', 'prepend');
			}

			let result	= this.query_result;

			if((data || (!this.async && !result?.args)) && wpjam.params.id && !wpjam.params.list_action && !wpjam.params.action){
				let id	= wpjam.params.id;

				delete wpjam.params.id;

				this.get_row(id)[0] ? this.update_row(id) : this.query({id: id});
			}

			data ? $('body').trigger('list_table_load', data) : $(window).on('load', ()=> $('body').trigger('list_table_load', data));

			return result;
		},

		table: function(data){
			let $form	= this.$form.attr('data-layout', this.layout).addClass('layout-'+this.layout);

			if(!data){
				_.each([
					['submit'],
					['keydown',	'.tablenav :input, .search-box :input'],
					['change',	'.tablenav [type="date"]'],
					['click',	'.list-table-filter, td a, th a, .pagination-links a, .prev-day, .next-day']
				], ([name, sel])=> $form.wpjam_on(name, sel, e => this.callback(e)));

				wpjam.action['list-table']	= this;
			}

			if(data && (data.table || data.tablenav)){
				$form.find('input[name="_wpnonce"], input[name="_wp_http_referer"]').remove();

				if(data.table){
					$form.wpjam_place(data.table, 'table, div.tablenav');
				}else{
					_.each(['top', 'bottom'], key => $form.find('div.tablenav.'+key).replaceWith(data.tablenav[key]));
				}
			}

			if(!data || data.table){
				let $table	= $form.find('table.wp-list-table');
				let columns	= {};
				this.$tbody	= this.$form.find('#the-list');
				this.name	= (this.$tbody.data('wp-lists') || ':post').split(':')[1];

				let $nav	= $form.find('.tablenav.top .tablenav-pages');
				let paged	= Number($nav.find('input.current-page').val()) || 1;

				if(paged > 1){
					let pages	= Number($nav.find('.total-pages').text().replace(/\D/g, ''));
					let total	= Number($nav.find('.displaying-num').text().replace(/\D/g, ''));
					let number	= this.$tbody.children('tr:not(.sum-row, .avg-row, .no-items, .ui-sortable-placeholder, [data-highlight="delete"])').length;

					$table.css('--offset', paged === pages ? total-number : (paged-1)*number);
				}

				$table.find('thead th i').wpjam_each($i => {
					let $th		= $i.closest('th');
					let col		= 'column-'+$th.attr('id');
					let data	= $i.appendTo($th).data();

					data.nowrap && $table.find('.'+col).addClass('nowrap');

					columns[col]	= {...data, left: $th.prevAll().toArray().reduce((sum, el)=> sum += $(el).outerWidth(), 0)};
				});

				sticky	= _.some(columns, data => data.sticky);

				sticky && ($table.width() > $form.width()) && $table.addClass('sticky-columns');

				this.columns	= {...columns, 'check-column' : {check:true, sticky, left: 0}};

				this.render($table);
			}

			if(!data || data.table || data.tablenav){
				$('<div class="actions overallactions"></div>').append(this.overall_actions).wpjam_placeTo($form.removeData('initialized'), '.overallactions').insertBefore($('.tablenav.top').find('div.tablenav-pages, br.clear').first());
			}
		},

		views: function(data){
			let $views	= $('ul.subsubsub');

			if(data){
				if(!data.views){
					return;
				}

				$views.empty().append($(data.views).html());

				data.type != 'list' && $views.find('a').removeClass('current').end().find('li').filter((_, el)=> $(el).hasClass(this.view)).find('a').addClass('current');
			}else{
				$views.wpjam_on('click', 'a', e => this.callback(e));
			}

			this.view	= $views.find('li:has(a.current)').attr('class');
		},

		left: function(data){
			let $left	= $('#col-left form').prop('novalidate', true);
			let $paged	= $left.find('input.current-page');

			if(!$left[0]){
				return;
			}

			if(data && data.currentTarget){
				let $el	= $(data.currentTarget);

				if($el.is('[data-id]')){
					$left.find('.left-current').removeClass('left-current');

					this.query({...wpjam.params, [wpjam.left_key]: $el.addClass('left-current').data('id')});
				}else{
					$paged.val($el.is('select.left-filter') ? 1 : parseInt($paged.val())+($el.is('.prev-page') ? -1 : ($el.is('.next-page') ? +1 : 0)));

					if(!$left.wpjam_validate()){
						return false;
					}

					this.query(wpjam.parse_params($left.serialize(), true));
				}

				return false;
			}

			if(data){
				if(!data.left){
					return;
				}

				$left.removeData('initialized').html(data.left);
			}else{
				_.each([
					['submit'],
					['change',	'select'],
					['click',	'.prev-page, .next-page, [data-id]'],
				], ([name, sel])=> $left.wpjam_on(name, sel, e => this.left(e)));
			}

			let $items	= $left.find('[data-id]');
			let paged	= parseInt($paged.addClass('expandable').val());
			let key		= wpjam.left_key = this.left_key;

			$left.find('a.prev-page').addClass('button').addClass(paged <= 1 && 'disabled');
			$left.find('a.next-page').addClass('button').addClass(paged >= parseInt($paged.attr('max')) && 'disabled');

			$items[0] && $items.wpjam_filter('data-id', wpjam.params[key] = wpjam.params[key] || $items.first().data('id')).addClass('left-current');

			this.$form.find('.sticky-columns').css('--left-height', $('#col-left table').height()+'px');

			$('a.page-title-action').clone().toggleClass('page-title-action button').prependTo($('div.overallactions'));
		},

		render: function($el){
			$el.is('td, th') || _.each(this.columns, (data, sel)=> {
				let $col	= $el.find('.'+sel);

				data.sticky	&& $col.addClass('sticky-column').css('left', data.left);
				data.nowrap	&& $col.addClass('nowrap');
				data.check	&& $col.wpjam_each($td => $td.find('input')[0] && $td.find('input').attr('title', '选择'+($td.nextAll('.column-primary')[0].childNodes[0].textContent.trim() || $td.find('input').val())));
			});

			$el.find('.image-items.sortable, .text-items.sortable').add($el.is('table') && this.sortable && this.$tbody).wpjam_each($s => {
				let tbody	= $s.is('tbody');
				let handle	= '.list-table-move-'+(tbody ? '' : 'item-')+'action';

				$s.sortable({
					...(tbody ? {items: this.sortable.items, axis:	'y'} : {items:	'> div[data-i]'}),
					handle,
					cursor:	'move',
					start:	(e, ui)=> {
						tbody && ui.placeholder.css({
							visibility:	'visible',
							height:		ui.helper.outerHeight()+'px',
							width:		ui.helper.outerWidth()+'px'
						});
					},
					update:	(e, ui)=> {
						let $handle	= ui.item.find(handle);
						let parts	= [$handle.data('data'), 'pos='+ui.item.prevAll().length, $s.sortable('serialize')].filter(Boolean);

						$handle.data('data', parts.join('&')).wpjam_action();
					}
				});
			});

			return this;
		},

		update_row: function(data, highlight=true){
			let $el	= data;

			if(!(data instanceof $)){
				if(this.layout == 'calendar'){
					_.each(data.data, (item, date)=> this.update_row($('td#date_'+date).html(item)));

					return this;
				}

				if(_.isObject(data) && data.bulk){
					_.each(data.data || data.ids, item => this.update_row(item));

					return this;
				}

				let id	= data;

				if(_.isObject(data)){
					id	= data.id;

					data.data && this.get_row(id).first().before(data.data).end().remove();
				}

				$el	= this.get_row(id);
			}

			highlight && $el.wpjam_highlight('add');

			return this.render($el);
		},

		delete_row: function(id){
			this.get_row(id).wpjam_highlight('delete').wpjam_remove(()=> this.$tbody.find('> tr')[0] || this.$tbody.append('<tr class="no-items"><td colspan="'+this.$form.find('tr').children().length+'" class="colspanchange">'+_wpMediaViewsL10n.noItemsFound+'</td></tr>'));
		},

		get_row: function(id){
			let $rows	= this.$tbody.find('tr');

			return $($rows.wpjam_filter('data-id', id)[0] || $rows.wpjam_filter($el=> $el.hasClass('tr-'+id) || $el[0].id  === this.name+'-'+id)[0]);
		},

		action: function(args){
			return wpjam.action('list-table', args);
		},

		query: function(params, validate=true){
			$('.notice-dismiss').trigger('click.wp-dismiss-notice');

			if(!params && validate && !this.$form.wpjam_validate()){
				return false;
			}

			wpjam.params	= params ? _.omit(params, v => _.isNull(v)) : wpjam.parse_params(this.$form.serialize(), true);

			return this.action({action_type: 'query_items', data: $.param(wpjam.params)});
		},

		callback: function(e){
			let $el	= $(e.currentTarget);

			if(e.type == 'click'){
				if($el.hasClass('list-table-action')){
					if($el.data('action') == 'add_item'){
						let max	= parseInt($el.closest('[data-field]').data('max_items'));

						if(max && $el.prevAll('[data-i]').length >= max){
							alert('最多只能添加'+max+'个');

							return false;
						}
					}

					return;
				}

				if($el.is('.prev-day, .next-day')){
					$el.siblings('[name="date"]')[0].stepUp($el.hasClass('prev-day') ? -1 : 1);

					return this.query(), false;
				}

				if($el.hasClass('list-table-filter')){
					return this.query($el.data('filter')), false;
				}

				if(this.ajax === false){
					return;
				}

				if($el.closest('tbody')[0] && (wpjam.plugin_page || !$el.attr('href').startsWith($('#adminmenu a.current').attr('href')))){
					return;
				}

				let params	= wpjam.parse_params(new URL($el.prop('href')).search);

				if(wpjam.builtin_page && (params.page || params.action)){
					return;
				}

				return this.query($el.is('th a, .pagination-links a') ? {
					...wpjam.params,
					..._.omit(params, 'page'),
					paged: params.paged || 1
				} : params), false;
			}else if(e.type == 'submit'){
				let $btn	= $(e.originalEvent.submitter);

				if($btn.is('#doaction, #doaction2')){
					let $select	= $btn.prev('select');
					let name	= $select.val();
					let $ids	= this.$tbody.find('.check-column input[type="checkbox"]:checked');
					let ba		= this.bulk_actions?.[name];

					if(ba && $ids[0]){
						return $select.data({
							...ba,
							...(name == 'delete' && ba.bulk === true && {bulk: 2}),
							ids: $ids.toArray().map(cb => cb.value)
						}).wpjam_action(), false;
					}
				}else if($btn.is('[name=filter_action], #search-submit')){
					if(this.ajax !== false){
						return this.query(), false;
					}
				}
			}else if(e.type == 'keydown'){
				if(e.key === 'Enter' && this.ajax !== false){
					if($el.is('#current-page-selector')){
						return this.query(_.extend(wpjam.params, {paged: parseInt($el.val())})), false;
					}else if(!$el.closest('.mu-text, .mu-fields')[0]){
						let $submit	= $el.closest(':has(:submit)').find(':submit');

						if($submit[0]){
							return $submit.first().trigger("click"), false;
						}
					}
				}
			}else if(e.type == 'change'){
				if($el.is('[name="date"]')){
					this.query();
				}
			}
		},

		before: function(args){
			let state	= ['list_action', 'id', 'data'];

			if(args.action_type == 'form'){
				if(!args.bulk){
					args.state	= state;
				}
			}else{
				if(args.bulk && args.bulk == 2 && !args.id){
					wpjam.dialog('close');

					return this.action({...args, id: args.ids.shift()}).then(()=> args.ids.length && setTimeout(()=> this.action(args), 400)) && false;
				}

				args.params	= _.omit(wpjam.params, state);
			}

			if(this.$tbody.find('.check-column')[0]){
				_.reduce(((args.bulk && args.bulk != 2) ? args.ids : (args.id ? [args.id] : [])), ($r, i)=> $r.add(this.get_row(i)), $()).find('.check-column input').before(wpjam.spinner);
			}
		},

		response: function(data, args){
			if(args.bulk){
				this.$form.find('thead, tfoot').find('.check-column input').prop('checked', false);
			}else{
				this.$tbody.find('> tr').not(args.id ? this.get_row(args.id) : '').wpjam_highlight();
			}

			let $item	= args.id && this.get_row(args.id).wpjam_scroll();
			let type	= data.type;

			if(['up', 'down', 'move'].includes(type)){
				$item.wpjam_highlight('move');

				if(type == 'up'){
					$item.insertBefore($item.prev());
				}else if(type == 'down'){
					$item.insertAfter($item.next());
				}
			}else if(!['form', 'append', 'redirect'].includes(type)){
				data.args && setTimeout(()=> this.action({...args, data: data.args}), 400);

				type == 'list' && args.list_action == 'delete' && this.delete_row(args.id);

				this.load(data);

				if(type == 'items'){
					_.each(data.items, item => this.process(item, args));
				}else{
					this.process(data, args);
				}
			}

			data.next && _.extend(wpjam.params, {list_action: data.next}, _.pick(args, ['id', 'data']));

			data.list_action	= args.list_action;
			data.action_type	= data.list_action_type	= args.action_type;

			return data;
		},

		process: function(data, args){
			let type	= data.type;
			let $dialog	= wpjam.dialog();

			args.action_type === 'query_items' && $('.notice.is-replaceable').remove();

			if($dialog[0] || args.action_type != 'submit'){
				$dialog[0] && data.form && wpjam.dialog(data);

				wpjam.notice(data.notice);
			}

			if(type == 'list'){
				$('html').scrollTop(0);

				((data.bulk && data.ids) || data.id) && this.update_row(data);
			}else if(['add', 'duplicate'].includes(type)){
				let pos		= (data.after || data.before);
				let $pos	= pos ? this.get_row(pos) : this.$tbody.find('> tr');
				let $row	= $(data.data);

				if(data.after || data.last){
					$pos.last().after($row);
				}else{
					$pos.first().before($row);
				}

				this.update_row(data).$form.find('tr.no-items').remove();
			}else if(['add_item', 'edit_item', 'del_item', 'move_item'].includes(type)){
				let params	= wpjam.parse_params(['add_item', 'edit_item'].includes(type) ? args.defaults : args.data);
				let $items	= (type == 'del_item' ? this : this.update_row(data, false)).get_row(data.id).find('[data-field]').wpjam_filter('data-field', params._field).find('[data-i]');

				if(type == 'add_item'){
					$items.last().wpjam_highlight('add');
				}else if(type == 'edit_item'){
					$items.wpjam_filter('data-i', params.i).wpjam_highlight('update');
				}else if(type == 'move_item'){
					$items.wpjam_filter('data-i', params.pos).wpjam_highlight('move');
				}else if(type == 'del_item'){
					$items.wpjam_filter('data-i', params.i).wpjam_highlight('delete').wpjam_remove();
				}
			}else if(type == 'delete'){
				_.each(data.bulk ? data.ids : [data.id], id => this.delete_row(id));
			}else{
				this.update_row(data);
			}
		}
	};

	wpjam.params = wpjam.parse_params(window.location.search, true);

	$.ajax	= wpjam.enhance($.ajax, (options)=> {
		let type	= typeof options.data;
		let data	= type == 'string' ? wpjam.parse_params(options.data) : (type == 'object' ? options.data : {});

		if(data.action){
			if(data.action.startsWith('wpjam-')){
				data	= wpjam.with_page(data);
			}else if(['fetch-list', 'inline-save-tax', 'get-comments', 'replyto-comment'].includes(data.action)){
				data.screen_id	= wpjam.screen_id;
				options.data	= type == 'string' ? $.param(data) : data;
			}
		}
	}, 'before');

	$(()=> wpjam.init());
})(jQuery);

jQuery.widget('wpjam.iris', jQuery.a8c.iris, {
	_create: function(){
		if(!Color.fn.fromHex6){
			Color.fn.fromHex6	= Color.fn.fromHex;
			Color.fn.fromHex	= function(color){
				color	= color.replace(/^#|^0x/, '');

				if(color.length === 8 && /^[0-9A-F]{8}$/i.test(color)){
					this.a(parseInt(color.substring(6), 16)/255);

					color	= color.substring(0, 6);
				}

				return this.fromHex6(color);
			};

			Color.fn.toString	= function(){
				return this.error ? '' : '#'+(parseInt(this._color, 10).toString(16).padStart(6, '0'))+(this._alpha < 1 ? parseInt(255*this._alpha, 10).toString(16).padStart(2, '0') : '');
			};
		}

		this._super();
	},
	_change: function(){
		if(this.element.data('alpha-enabled')){
			this._inited || this.controls.strip.width(18).clone(false, false).find('> div').slider({
				orientation: 'vertical',
				value: parseInt(this._color.a()*100),
				slide: (e, ui)=> {
					this._color.a(parseFloat(ui.value/100));
					this.active	= 'strip';
					this._change();
				}
			}).end().insertAfter(this.controls.strip);

			this.element.closest('.wp-picker-container').css('--color', this._color.toString() || '#FFFFFF80');
		}

		this._super();
	}
});
