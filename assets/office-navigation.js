/* Phase Two navigation. Views retain their own records, forms and scroll state. */
(function(root){
  'use strict';
  function create(config){
    var active='',busy=false,roots={},ready={};
    function primary(name,node){
      node.classList.add('office-root');node.hidden=false;node.inert=false;
      node.setAttribute('role','region');node.removeAttribute('aria-modal');
      node.removeAttribute('aria-labelledby');
      node.setAttribute('aria-label',{customers:'Customers',shop:'Shop',sales:'Sales'}[name]);
    }
    async function show(name,options){
      options=options||{};if(!Object.prototype.hasOwnProperty.call(config.views,name)||busy)return false;if(active===name)return true;busy=true;
      try{
        var node=roots[name];if(!ready[name]){node=config.views[name].mount();roots[name]=node;ready[name]=true;}
        if(active&&roots[active]){roots[active].hidden=true;roots[active].inert=true;}
        active=name;primary(name,node);
        Object.keys(config.buttons).forEach(function(key){var b=config.buttons[key],selected=key===name;b.classList.toggle('on',selected);if(selected)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
        config.decorate(name,node);
        try{config.remember(name);}catch(_){}
        if(!options.fromHistory)config.route(name,!!options.replace);
        config.views[name].refresh();
        return true;
      }finally{busy=false;}
    }
    // Cross-module customer/invoice pickers keep their existing modal behavior.
    function prepare(name,picker){var node=roots[name]||config.views[name].node();if(node&&(active!==name||picker)){node.classList.remove('office-root');node.inert=false;node.setAttribute('role','dialog');node.setAttribute('aria-modal','true');}}
    function restore(name){var node=roots[name]||config.views[name].node();if(!node)return;if(active===name){primary(name,node);config.decorate(name,node);config.views[name].refresh();}else{node.hidden=true;node.inert=true;}}
    async function leave(trash){if(busy)return false;busy=true;try{if(!(await config.canLeave()))return false;config.orders(!!trash);return true;}finally{busy=false;}}
    Object.keys(config.buttons).forEach(function(name){config.buttons[name].addEventListener('click',function(){show(name);});});
    config.onHistory(function(name){show(name,{fromHistory:true});});
    return {show:show,prepare:prepare,restore:restore,leave:leave,current:function(){return active;},isPrimary:function(name){var n=roots[name];return active===name&&n&&n.classList.contains('office-root');}};
  }
  root.BrochOfficeNavigation=Object.freeze({create:create});
})(window);
