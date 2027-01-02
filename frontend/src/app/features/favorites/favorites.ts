import { Component } from '@angular/core';
import { Cards } from '../../shared/cards';
import { View } from '../../core/store';
@Component({
  imports: [Cards],
  template: '<um-cards [items]="s.favorites()" empty="لا توجد إعلانات في المفضلة."/>',
})
export default class Favorites extends View {}
