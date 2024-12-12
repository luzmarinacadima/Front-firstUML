import { Component, AfterViewInit, ViewChild, ElementRef, OnInit, inject } from '@angular/core';
import * as go from 'gojs';
import { v4 as uuidv4 } from 'uuid';
import { ToastrService } from 'ngx-toastr';
import { SocketService } from '../../../services/pizarra/socket/socket.service';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { PizarraService } from '../../../services/pizarra/pizarra.service';
import { LoginService } from '../../../services/auth/login.service';
const $ = go.GraphObject.make;
@Component({
  selector: 'app-pizarr-paint',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './pizarr-paint.component.html',
  styleUrl: './pizarr-paint.component.css'
})
export class PizarrPaintComponent implements AfterViewInit, OnInit {

  toastr = inject(ToastrService);
  myDiagram: go.Diagram | undefined;
  selectedLinkType: string = 'Association';
  @ViewChild('importFileInput') importFileInput!: ElementRef<HTMLInputElement>;
  cliente_id?: bigint;
  linkDataArray = [{}];
  id: number = 0;
  rol?: string;
  jsonEntity?: string;
  jsonLink?: string;
  constructor(
    private socket: SocketService,
    private route: Router,
    private activaRoute: ActivatedRoute,
    private pizarraService: PizarraService,
    private loginService: LoginService
  ) {
    this.activaRoute.queryParams.subscribe(params => {
      this.id = params['id']
      this.rol = params['rol']
      this.jsonEntity = params['jsonEntity']
      this.jsonLink = params['jsonLink']
      this.loginService.user.subscribe({
        next: (user) => {
          this.cliente_id = user?.id
          console.log("cliente_id:", this.cliente_id)
        },
        error: (error) => {
          console.log("error al recibir el id del usuario autenticado:", error)
        }
      })
    })

  }
  ngOnInit(): void {
    this.socket.connect().subscribe({
      next: (mensajeJson) => {
        try {

          const mensaje = JSON.parse(mensajeJson);
          console.log("mensaje:", mensaje);
          if (mensaje["cliente_id"] == this.cliente_id) {
            return;
          }
          console.log("cliente no iguales")

          if (this.myDiagram) {
            switch (mensaje.tipo) {
              case "nueva entidad":
                this.myDiagram.model.addNodeData(mensaje.data);
                this.myDiagram.model = new go.GraphLinksModel(this.myDiagram.model.nodeDataArray, this.linkDataArray);
                break;
              case "update entidad":
                this.updateNodeData(mensaje.data, mensaje.bloqueado)
                break;
              case "editar enlace":
                console.log("editando...........")
                console.log("linkData:", mensaje.data)
                console.log("linkDataArray:", this.linkDataArray)
                this.findAndSaveLinkDataForKey(mensaje.data, mensaje.bloqueado)
                break;
              default:
                console.log("nuevo enlace")
                const linkData =
                {
                  key: mensaje.data.key,
                  from: mensaje.data.from,
                  to: mensaje.data.to,
                  category: mensaje.data.category,
                  text: mensaje.data.text,
                  origen: mensaje.data.origen,
                  destino: mensaje.data.destino,
                  bloqueado: mensaje.data.bloqueado
                };
                console.log("nodos:", this.myDiagram.model.nodeDataArray)
                console.log("nuevo linkData:", linkData)
                this.linkDataArray.push(linkData);
                console.log("linkDataArray:", this.linkDataArray)
                this.myDiagram.model = new go.GraphLinksModel(this.myDiagram.model.nodeDataArray, this.linkDataArray);
                break;
            }

          }
        } catch (error) {
          console.log(error)
        }
      },
      error: (error) => {
        console.error("Error al recibir mensaje:", error);
      }
    });
  }

  ngAfterViewInit(): void {
    this.init();

  }


  init() {
    // Asegura que myDiagram sea del tipo go.Diagram
    this.myDiagram = new go.Diagram('myDiagramDiv', {
      'undoManager.isEnabled': true,
      layout: $(go.ForceDirectedLayout, {
        maxIterations: 100,                // Ajusta la cantidad de iteraciones para encontrar una buena distribución
        defaultSpringLength: 50,           // Ajusta la longitud de los "muelles" para espaciar los nodos
        defaultElectricalCharge: 100,      // Ajusta la carga eléctrica para evitar superposiciones
        isOngoing: false                   // Desactiva el layout continuo para que solo se aplique al inicio
      }),
      initialAutoScale: go.Diagram.Uniform  // Escala automáticamente el diagrama para que los nodos estén en el centro
    });

    // Asegúrate de que el código corre después de la inicialización
    this.myDiagram.addDiagramListener("LayoutCompleted", (e) => {
      e.diagram.nodes.each((node) => {
        node.location = node.position;  // Mantiene la posición original de los nodos
      });
    });
    // Muestra la visibilidad como un solo carácter
    function convertVisibility(v: string) {
      switch (v) {
        case 'public': return '+';
        case 'private': return '-';
        case 'protected': return '#';
        case 'package': return '~';
        default: return '+';
      }
    }

    // Plantilla de propiedades
    var propertyTemplate = new go.Panel('Horizontal',)
      .add(
        new go.TextBlock({ isMultiline: false, editable: false, width: 12 })
          .bind('text', 'visibility', convertVisibility),
        new go.TextBlock({
          isMultiline: false,
          editable: true,
          textValidation: function (textBlock: any, oldText, newText) {
            if (textBlock.part.data.bloqueado) {
              alert("otro usuario del grupo esta editando la entidad")
              return false;
            }
            return newText.trim() !== "";
          },
          textEdited: (textBlock, oldText, newText) => {
            if (textBlock.part && this.myDiagram) {
              this.myDiagram.model.startTransaction("setAtributeName");
              console.log("nuevo nombre de atributo:", newText)
              const textoAntiguo = textBlock.part.data.name;
              this.myDiagram.model.set(textBlock.part.data.properties, "name", newText);
              console.log("textBlock.part.data:", textBlock.part.data)
              if (textoAntiguo != textBlock.part.data.name) {
                this.socket.updateEntity(textBlock.part.data, this.cliente_id, false);
              } else {
                console.log("el nombre del atributo no cambio")
              }
              this.myDiagram.model.commitTransaction("setAtributeName");
            }
          },

        })
          .bindTwoWay('text', 'name')
          .bind('isUnderline', 'scope', s => s[0] == 'c'),
        new go.TextBlock(' ')
          .bind('text', 'type', t => t ? ':' : ':'),
        new go.TextBlock({
          isMultiline: false,
          editable: true,
          textValidation: function (textBlock: any, oldText, newText) {
            if (textBlock.part.data.bloqueado) {
              alert("otro usuario del grupo esta editando la entidad")
              return false;
            }
            return newText.trim() !== "";
          },
          textEdited: (textBlock, oldText, newText) => {
            if (textBlock.part && this.myDiagram) {
              this.myDiagram.model.startTransaction("setAtributeType");
              const textoAntiguo = textBlock.part.data.type;
              this.myDiagram.model.set(textBlock.part.data.properties, "type", newText);
              if (textoAntiguo != textBlock.part.data.type) {
                this.socket.updateEntity(textBlock.part.data, this.cliente_id, false);
              } else {
                console.log("el tipo del atributo no cambio")
              }
              this.myDiagram.model.commitTransaction("setAtributeType");
            }
          },

        })
          .bindTwoWay('text', 'type'),
        new go.TextBlock({
          isMultiline: false, editable: false
        })
          .bind('text', 'default', s => s ? '=' + s : '')
      );

    // Plantilla de métodos
    var methodTemplate = new go.Panel('Horizontal')
      .add(new go.TextBlock({ isMultiline: false, editable: true, width: 12 })
        .bind('text', 'visibility', convertVisibility),
        new go.TextBlock({
          isMultiline: false,
          editable: true
        })
          .bindTwoWay('text', 'name')
          .bind('isUnderline', 'scope', s => s[0] === 'c'),
        new go.TextBlock('()')
          .bind('text', 'parameters', parr => {
            var s = '(';
            for (var i = 0; i < parr.length; i++) {
              var param = parr[i];
              if (i > 0) s += ', ';
              s += param.name + ': ' + param.type;
            }
            return s + ')';
          }),
        new go.TextBlock('')
          .bind('text', 'type', t => t ? ' :' : ''),
        new go.TextBlock({
          isMultiline: false,
          editable: true,
          //---------------------------------------- 
        })
          .bindTwoWay('text', 'type')
      );

    // Plantilla de nodos
    this.myDiagram.nodeTemplate = go.GraphObject.make(go.Node, 'Auto',
      {
        locationSpot: go.Spot.Center,
        contextMenu: go.GraphObject.make(go.Adornment, 'Vertical',
          go.GraphObject.make(
            go.TextBlock, "Agregar atributo",
            {
              click: (e: any, obj: any) => this.addAttribute(obj),
              background: "white",
              stroke: "black",
              font: "12pt sans-serif",
              margin: 2,
              mouseEnter: (e: any, obj: any) => obj.background = "lightgreen",
              mouseLeave: (e: any, obj: any) => obj.background = "white",
              cursor: "pointer"
            }
          ),
          go.GraphObject.make(
            go.TextBlock, "Agregar metodo",
            {
              click: (e: any, obj: any) => this.addMethod(e, obj),
              background: "white",
              stroke: "black",
              font: "12pt sans-serif",
              margin: 2,
              mouseEnter: (e: any, obj: any) => obj.background = "lightgreen",
              mouseLeave: (e: any, obj: any) => obj.background = "white",
              cursor: "pointer"
            }
          ),
          go.GraphObject.make(
            go.TextBlock, "Cambiar color",
            {
              click: (e: any, obj: any) => this.changeColor(e, obj),
              background: "white",
              stroke: "black",
              font: "12pt sans-serif",
              margin: 2,
              mouseEnter: (e: any, obj: any) => obj.background = "lightgreen",
              mouseLeave: (e: any, obj: any) => obj.background = "white",
              cursor: "pointer"
            }
          )
        )
      },
      go.GraphObject.make(go.Shape, {
        fill: 'lightyellow',
        strokeWidth: 1,
        stroke: 'black',
        portId: "",
        cursor: "pointer",
        fromLinkable: true, fromLinkableSelfNode: true, fromLinkableDuplicates: true,
        toLinkable: true, toLinkableSelfNode: true, toLinkableDuplicates: true
      }, new go.Binding('fill', 'color')),
      go.GraphObject.make(go.Panel, 'Table', { defaultRowSeparatorStroke: 'black' })
        .add(
          go.GraphObject.make(
            go.TextBlock, {
            row: 0,
            columnSpan: 2,
            margin: 3,
            alignment: go.Spot.Center,
            font: 'bold 12pt sans-serif',
            isMultiline: false,
            editable: true,
            textValidation: function (textBlock: any, oldText: any, newText: any) {
              if (textBlock.part.data.bloqueado) {
                alert("otro usuario del grupo esta editando la entidad")
                return false;
              }
              if (typeof newText === "string") {
                return newText.trim() !== "";  // Solo valida si es una cadena
              }
              return false;
            },
            textEdited: (textBlock: any, oldText: any, newText: any) => {
              if (textBlock.part && this.myDiagram) {
                this.myDiagram.model.startTransaction("seEntity");
                console.log("nuevo nombre:", newText);
                const textoAntiguo = textBlock.part.data.name;
                if (typeof newText === "string") {
                  this.myDiagram.model.set(textBlock.part.data, "name", newText);
                }
                console.log("textBlock.part.data:", textBlock.part.data);
                if (textoAntiguo !== textBlock.part.data.text) {
                  this.socket.updateEntity(textBlock.part.data, this.cliente_id, false);
                } else {
                  console.log("el destino no cambió");
                }
                this.myDiagram.model.commitTransaction("seEntity");
              }
            },
          }).bindTwoWay('text', 'name'),
          go.GraphObject.make(go.Panel, 'Vertical',
            {
              name: 'PROPERTIES',
              row: 1, margin: 3,
              stretch: go.GraphObject.Horizontal,
              defaultAlignment: go.Spot.Left,
              background: 'lightyellow',
              itemTemplate: propertyTemplate
            }
          ).bind('itemArray', 'properties'),
          go.GraphObject.make(go.Panel, 'Vertical',
            {
              name: 'METHODS',
              row: 2, margin: 3,
              stretch: go.GraphObject.Horizontal,
              defaultAlignment: go.Spot.Left,
              background: 'lightyellow',
              itemTemplate: methodTemplate
            }
          ).bind('itemArray', 'methods')
        )
    );



    this.myDiagram.linkTemplateMap.add(
      'Generalization',
      new go.Link({
        relinkableFrom: true,
        relinkableTo: true,
        resegmentable: true,
        toShortLength: 2,
        routing: go.Link.Orthogonal,
        reshapable: true
      })
        .add(
          new go.Shape(),
          new go.Shape({ toArrow: 'Triangle', fill: 'white' }),
        )
    );

    // Asociación
    this.myDiagram.linkTemplateMap.add(
      'Association',
      new go.Link({
        relinkableFrom: true,
        relinkableTo: true,
        toShortLength: 2,
        resegmentable: true,
        routing: go.Link.Orthogonal,
        reshapable: true
      })
        .add(
          new go.Shape(),
          new go.TextBlock(
            {
              editable: true,
              segmentOffset: new go.Point(0, -10),
              textValidation: function (textBlock: any, oldText, newText) {
                if (textBlock.part.data.bloqueado) {
                  alert("otro usuario del grupo esta editando la entidad")
                  return false;
                }
                return newText.trim() !== "";
              },
              textEdited: (textBlock, oldText, newText) => {
                if (textBlock.part && this.myDiagram) {
                  this.myDiagram.model.startTransaction("seCardinalidad");
                  console.log("nuevo texto:", newText)
                  const textoAntiguo = textBlock.part.data.text;
                  this.myDiagram.model.set(textBlock.part.data, "text", newText);
                  console.log("textBlock.part.data:", textBlock.part.data)
                  if (textoAntiguo != textBlock.part.data.text) {
                    this.socket.editLink(textBlock.part.data, this.cliente_id, false);
                  } else {
                    console.log("el destino no cambio")
                  }
                  this.myDiagram.model.commitTransaction("seCardinalidad");
                  // Envía los datos actualizados a través del socket
                }
              },
            }).bind("text"),
          new go.TextBlock
            (
              {
                font: 'bold 10pt sans-serif',
                segmentIndex: 0,
                segmentOffset: new go.Point(NaN, NaN),
                segmentOrientation: go.Orientation.Upright,
                contextMenu: this.createCardinalidadContextMenu("origen"),
              }
            ).bind("text", "origen"),
          new go.TextBlock
            (
              {
                font: 'bold 10pt sans-serif',
                segmentIndex: -1,
                segmentOffset: new go.Point(NaN, NaN),
                segmentOrientation: go.Orientation.Upright,
                contextMenu: this.createCardinalidadContextMenu("destino"),
              }
            ).bind("text", "destino")
        ));

    // Composición
    this.myDiagram.linkTemplateMap.add(
      'Composition', new go.Link({
        relinkableFrom: true,
        relinkableTo: true,
        toShortLength: 2,
        resegmentable: true,
        routing: go.Link.Orthogonal,
        reshapable: true
      })
        .add(
          new go.Shape(),
          new go.Shape({ fromArrow: 'Diamond', fill: 'black' }),
          new go.TextBlock({ editable: true, segmentOffset: new go.Point(0, -10) }).bind("text"),
          new go.TextBlock
            (
              {
                font: 'bold 10pt sans-serif',
                segmentIndex: 0,
                segmentOffset: new go.Point(NaN, NaN),
                segmentOrientation: go.Orientation.Upright,
                contextMenu: this.createCardinalidadContextMenu("origen"),
              }
            ).bind("text", "origen"),
          new go.TextBlock
            (
              {
                font: 'bold 10pt sans-serif',
                segmentIndex: -1,
                segmentOffset: new go.Point(NaN, NaN),
                segmentOrientation: go.Orientation.Upright,
                contextMenu: this.createCardinalidadContextMenu("destino"),
              }
            ).bind("text", "destino")
        )
    );

    // Agregación
    this.myDiagram.linkTemplateMap.add(
      'Agregation', new go.Link({
        relinkableFrom: true,
        relinkableTo: true,
        toShortLength: 2,
        resegmentable: true,
        routing: go.Link.Orthogonal,
        reshapable: true
      })
        .add(
          new go.Shape(),
          new go.Shape({ fromArrow: 'Diamond', fill: 'white' }),
          new go.TextBlock({ editable: true, segmentOffset: new go.Point(0, -10) }).bind("text"),
          new go.TextBlock
            (
              {
                font: 'bold 10pt sans-serif',
                segmentIndex: 0,
                segmentOffset: new go.Point(NaN, NaN),
                segmentOrientation: go.Orientation.Upright,
                contextMenu: this.createCardinalidadContextMenu("origen"),

              }
            ).bind("text", "origen"),
          new go.TextBlock
            (
              {
                font: 'bold 10pt sans-serif',
                segmentIndex: -1,
                segmentOffset: new go.Point(NaN, NaN),
                segmentOrientation: go.Orientation.Upright,
                contextMenu: this.createCardinalidadContextMenu("destino"),
              }
            ).bind("text", "destino")
        )
    );
    let nodeDataArray: any = [];
    if (this.jsonEntity) {
      const diagramaObject = JSON.parse(this.jsonEntity);
      console.log("JSON parseado:", diagramaObject);
      nodeDataArray = diagramaObject;
    }
    if (this.jsonLink) {
      const diagramaObject = JSON.parse(this.jsonLink);
      this.linkDataArray = diagramaObject
    }


    this.myDiagram.model = new go.GraphLinksModel(nodeDataArray, this.linkDataArray);

    this.myDiagram.addDiagramListener('LinkDrawn', (e: go.DiagramEvent) => {
      const link = e.subject as go.Link;
      if (link) {
        link.category = this.selectedLinkType;
        const uniqueKey = this.generateUniqueKeyForLink();
        this.myDiagram?.model.commit(m => {
          m.set(link.data, 'key', uniqueKey);
          m.set(link.data, 'bloqueado', false);
          m.set(link.data, 'text', 'text');
          if (link.category == "Association" || link.category == "Agregation" || link.category == "Composition") {
            m.set(link.data, 'origen', '1');
            m.set(link.data, 'destino', '*');
          }
          //----------------------------------------------------
          //this.linkDataArray.push(link.data);
          console.log("linkDataArray:", this.linkDataArray)
          this.socket.sendMessageNewLink(link.data, this.cliente_id);
        });
      }
    });
    const self = this;
    this.myDiagram.toolManager.textEditingTool.doActivate = function () {
      const tb = this.textBlock;
      if (tb !== null && tb.part !== null && tb.part.data) {
        const data = tb.part.data;
        this.diagram.startTransaction("initBloqueo");
        console.log("longitud de objeto:", Object.keys(data).length, "  data:", data)
        if (Object.keys(data).length > 5) {
          self.socket.editLink(data, self.cliente_id, true);
        } else {
          self.socket.updateEntity(data, self.cliente_id, true);
        }
        this.diagram.commitTransaction("endBloqueo");
      }
      go.TextEditingTool.prototype.doActivate.call(this);
    };
    this.myDiagram.toolManager.textEditingTool.doDeactivate = function () {
      const tb = this.textBlock;
      if (tb !== null && tb.part !== null && tb.part.data) {
        const data = tb.part.data;
        this.diagram.startTransaction("finBloqueo");
        if (Object.keys(data).length > 5) {
          self.socket.editLink(data, self.cliente_id, false);
        } else {
          self.socket.updateEntity(data, self.cliente_id, false);
        }
        this.diagram.commitTransaction("endFinBloqueo");
      }
      go.TextEditingTool.prototype.doDeactivate.call(this);
    };
    this.exportToXML = this.exportToXML.bind(this);
  }

  addEntity() {
    if (!this.myDiagram) return;

    this.myDiagram.startTransaction('add entity');
    const newNode = {
      key: Math.floor(Math.random() * 1000),
      name: "Entity",
      bloqueado: false,
      properties: [],
      methods: []
    };
    this.myDiagram.model.addNodeData(newNode);
    this.myDiagram.commitTransaction('add entity');
    this.myDiagram.model = new go.GraphLinksModel(this.myDiagram.model.nodeDataArray, this.linkDataArray);
    this.socket.sendMessageNewEntity(newNode, this.cliente_id)
  }

  setLinkType(type: string) {
    this.selectedLinkType = type;
  }
  changeColor(e: any, obj: any) {
    if (this.myDiagram) {
      this.myDiagram.commit(d => {
        const contextmenu = obj.part;
        const nodedata = contextmenu.data;
        let newcolor = "lightblue";
        switch (nodedata.color) {
          case "lightblue": newcolor = "lightgreen"; break;
          case "lightgreen": newcolor = "lightyellow"; break;
          case "lightyellow": newcolor = "orange"; break;
          case "orange": newcolor = "lightblue"; break;
        }
        d.model.set(nodedata, "color", newcolor);
        this.socket.updateEntity(nodedata, this.cliente_id, false)
      }, "changed color");
    }
  }
  addMethod(e: any, obj: any) {
    if (this.myDiagram) {
      const button = obj.part;
      const node = button.adornedObject as go.Node;
      const nodeData = node.data;

      const name = prompt('Ingrese el nombre del nuevo método:');
      const type = prompt('Ingrese el tipo del nuevo método:');

      if (name && type) {
        const addParameters = confirm('¿Desea agregar parámetros? (OK para Sí, Cancelar para No)');

        const parametros: any[] = [];

        if (addParameters) {
          while (true) {
            const paramName = prompt('Ingrese el nombre del parámetro:');
            const paramType = prompt('Ingrese el tipo del parámetro:');

            if (paramName && paramType) {
              parametros.push({ name: paramName, type: paramType });
            } else {
              alert('Nombre y tipo del parámetro son requeridos.');
              continue;
            }

            const continueAdding = confirm('¿Desea seguir agregando parámetros? (OK para Sí, Cancelar para No)');
            if (!continueAdding) {
              break;
            }
          }
        }

        this.myDiagram.model.commit(m => {
          if (!nodeData.methods) nodeData.methods = [];
          nodeData.methods.push({ name: name, parameters: parametros, visibility: type });
          m.updateTargetBindings(nodeData);
        }, 'add method');
        this.socket.updateEntity(nodeData, this.cliente_id, false)
      } else {
        alert('Nombre y tipo del método son requeridos.');
      }
    }
  }

  addAttribute(obj: any) {
    if (this.myDiagram) {
      const button = obj.part;
      const node = button.adornedObject as go.Node;
      const nodeData = node.data;

      const name = prompt('Ingrese el nombre del nuevo atributo:');
      const type = prompt('Ingrese el tipo del nuevo atributo:');
      if (name && type) {
        this.myDiagram.model.commit(m => {
          if (!nodeData.properties) nodeData.properties = [];
          nodeData.properties.push({ name: name, type: type, visibility: 'public' });
          console.log(nodeData.properties)
          m.updateTargetBindings(nodeData);
          this.socket.updateEntity(nodeData, this.cliente_id, false)
        }, 'add attribute');
      }
    }
  }
  createCardinalidadContextMenu(referencia: string): go.Adornment {
    const cardinalidades = ["1", "*", "0..1", "0..*", "1..*", "1..1"];

    const menuItems = cardinalidades.map(label =>
      go.GraphObject.make(go.TextBlock, label, {
        click: (e: any, obj: any) => this.setCardinalidad(e, obj, referencia),
        background: "white",
        stroke: "black",
        font: "12pt sans-serif",
        margin: 2,
        mouseEnter: (e: any, obj: any) => { obj.background = "lightgreen"; },
        mouseLeave: (e: any, obj: any) => { obj.background = "white"; },
        cursor: "pointer"
      })
    );

    return go.GraphObject.make(go.Adornment, 'Vertical', ...menuItems);
  }
  setCardinalidad(e: any, obj: any, referencia: string) {
    console.log('Inicio setCardinalidad');
    const adorn = obj.part as go.Adornment;
    const adornedPart = adorn.adornedPart;
    if (adornedPart) {
      const nuevaCardinalidad = obj.text;
      if (this.myDiagram) {
        this.myDiagram.model.startTransaction("setCardinalidad");
        this.myDiagram.model.set(adornedPart.data, referencia, nuevaCardinalidad);
        this.socket.editLink(adornedPart.data, this.cliente_id, false);
        console.log("adornedPart.data:", adornedPart.data)
        this.myDiagram.model.commitTransaction("setCardinalidad");
      }
    } else {
      console.warn("adornedPart no es un Link", adornedPart);
    }
  }

  exportToXML(): void {
    if (!this.myDiagram) {
      console.error('Diagrama no inicializado.');
      return;
    }

    // Obtener los datos del diagrama
    const nodeDataArray = this.myDiagram.model.nodeDataArray;
    const linkDataArray: any[] = [];

    // Recorre todos los enlaces del diagrama y obtiene sus datos
    this.myDiagram.links.each((link) => {
      linkDataArray.push(link.data);
    });

    // Función para convertir un nodo a formato XMI
    function nodeToXMI(node: any) {
      const name = node.name || '';
      const xmiId = node.key || ''; // Usar 'key' como xmi.id
      const visibility = node.visibility || 'public';
      const color = node.color || 'lightyellow';

      // Atributos y métodos para el nodo
      const attributes = node.properties || [];
      const methods = node.methods || [];

      // Convertir atributos a formato XMI
      const attributesXML = attributes.map((attr: any) => `
        <UML:Attribute name="${attr.name}" changeable="${attr.changeable || 'none'}" visibility="${attr.visibility || 'public'}" ownerScope="${attr.ownerScope || 'instance'}" targetScope="${attr.targetScope || 'instance'}">
          <UML:Attribute.initialValue>
            <UML:Expression/>
          </UML:Attribute.initialValue>
          <UML:StructuralFeature.type>
            <UML:Classifier xmi.idref="${attr.typeId || ''}"/>
          </UML:StructuralFeature.type>
          <UML:ModelElement.taggedValue>
            <UML:TaggedValue tag="type" value="${attr.type || 'int'}"/>
            <UML:TaggedValue tag="containment" value="${attr.containment || 'Not Specified'}"/>
            <UML:TaggedValue tag="ordered" value="${attr.ordered || '0'}"/>
            <UML:TaggedValue tag="static" value="${attr.static || '0'}"/>
            <UML:TaggedValue tag="collection" value="${attr.collection || 'false'}"/>
            <UML:TaggedValue tag="position" value="${attr.position || '0'}"/>
            <UML:TaggedValue tag="lowerBound" value="${attr.lowerBound || '1'}"/>
            <UML:TaggedValue tag="upperBound" value="${attr.upperBound || '1'}"/>
            <UML:TaggedValue tag="duplicates" value="${attr.duplicates || '0'}"/>
            <UML:TaggedValue tag="ea_guid" value="${attr.guid || ''}"/>
            <UML:TaggedValue tag="ea_localid" value="${attr.localid || ''}"/>
            <UML:TaggedValue tag="styleex" value="${attr.styleex || 'volatile=0;'}"/>
          </UML:ModelElement.taggedValue>
        </UML:Attribute>
      `).join('');

      // Convertir métodos a formato XMI
      const methodsXML = methods.map((method: any) => `
        <UML:Operation name="${method.name}" visibility="${method.visibility || 'public'}" ownerScope="${method.ownerScope || 'instance'}" isQuery="${method.isQuery || 'false'}" concurrency="${method.concurrency || 'sequential'}">
          <UML:ModelElement.taggedValue>
            <UML:TaggedValue tag="type" value="${method.returnType || 'void'}"/>
            <UML:TaggedValue tag="const" value="${method.const || 'false'}"/>
            <UML:TaggedValue tag="synchronised" value="${method.synchronised || '0'}"/>
            <UML:TaggedValue tag="concurrency" value="${method.concurrency || 'Sequential'}"/>
            <UML:TaggedValue tag="position" value="${method.position || '0'}"/>
            <UML:TaggedValue tag="pure" value="${method.pure || '0'}"/>
            <UML:TaggedValue tag="ea_guid" value="${method.guid || ''}"/>
            <UML:TaggedValue tag="ea_localid" value="${method.localid || ''}"/>
          </UML:ModelElement.taggedValue>
          <UML:BehavioralFeature.parameter>
            ${method.parameters.map((param: any) => `
              <UML:Parameter kind="${param.kind || 'in'}" visibility="${param.visibility || 'public'}">
                <UML:Parameter.type>
                  <UML:Classifier xmi.idref="${param.typeId || ''}"/>
                </UML:Parameter.type>
                <UML:ModelElement.taggedValue>
                  <UML:TaggedValue tag="pos" value="${param.pos || '0'}"/>
                  <UML:TaggedValue tag="type" value="${param.type || 'void'}"/>
                  <UML:TaggedValue tag="const" value="${param.const || 'false'}"/>
                  <UML:TaggedValue tag="ea_guid" value="${param.guid || ''}"/>
                </UML:ModelElement.taggedValue>
                <UML:Parameter.defaultValue>
                  <UML:Expression/>
                </UML:Parameter.defaultValue>
              </UML:Parameter>
            `).join('')}
          </UML:BehavioralFeature.parameter>
        </UML:Operation>
      `).join('');

      // Combinar atributos y métodos en un único <UML:Classifier.feature>
      const featuresXML = `
        <UML:Classifier.feature>
          ${attributesXML}
          ${methodsXML}
        </UML:Classifier.feature>
      `;

      return `
        <UML:Class name="${name}" xmi.id="${xmiId}" visibility="${visibility}">
          <UML:ModelElement.taggedValue>
            <UML:TaggedValue tag="ea_stype" value="Class"/>
            <UML:TaggedValue tag="color" value="${color}"/>
          </UML:ModelElement.taggedValue>
          ${featuresXML}
        </UML:Class>
      `;
    }

    // Función para convertir un enlace a formato XMI
    function linkToXMI(link: any) {
      const from = link.from; // Debe ser el xmi.id del nodo de origen
      const to = link.to;     // Debe ser el xmi.id del nodo de destino
      const type = link.category;
      const xmiId = link.key || `EAID_${uuidv4().toUpperCase()}`; // Generar ID único si no existe

      let relacion: string = ``;

      switch (type) {
        case "Association":
          relacion = `
            <UML:Association xmi.id="${xmiId}" visibility="public" isRoot="false" isLeaf="false" isAbstract="false">
              <UML:ModelElement.taggedValue>
                <UML:TaggedValue tag="style" value="3"/>
                <UML:TaggedValue tag="ea_type" value="Association"/>
                <UML:TaggedValue tag="direction" value="Unspecified"/>
                <UML:TaggedValue tag="linemode" value="3"/>
                <UML:TaggedValue tag="linecolor" value="-1"/>
                <UML:TaggedValue tag="linewidth" value="0"/>
                <UML:TaggedValue tag="seqno" value="0"/>
                <UML:TaggedValue tag="headStyle" value="0"/>
                <UML:TaggedValue tag="lineStyle" value="0"/>
                <UML:TaggedValue tag="ea_localid" value="${link.ea_localid || '0'}"/>
                <UML:TaggedValue tag="ea_sourceName" value="${link.ea_sourceName || 'Entity'}"/>
                <UML:TaggedValue tag="ea_targetName" value="${link.ea_targetName || 'Entity'}"/>
                <UML:TaggedValue tag="ea_sourceType" value="${link.ea_sourceType || 'Class'}"/>
                <UML:TaggedValue tag="ea_targetType" value="${link.ea_targetType || 'Class'}"/>
                <UML:TaggedValue tag="ea_sourceID" value="${from}"/>
                <UML:TaggedValue tag="ea_targetID" value="${to}"/>
                <UML:TaggedValue tag="virtualInheritance" value="${link.virtualInheritance || '0'}"/>
                <UML:TaggedValue tag="lb" value="${link.origen}"/>
                <UML:TaggedValue tag="rb" value="${link.destino}"/>
              </UML:ModelElement.taggedValue>
              <UML:Association.connection>
                <UML:AssociationEnd visibility="${link.src_visibility || 'public'}" 
                                    aggregation="${link.src_aggregation || 'none'}" 
                                    multiplicity="${link.origen}" 
                                    isOrdered="${link.src_isOrdered || 'false'}" 
                                    targetScope="${link.src_targetScope || 'instance'}" 
                                    changeable="${link.src_changeable || 'none'}" 
                                    isNavigable="${link.src_isNavigable || 'false'}" 
                                    type="${from}">
                  <UML:ModelElement.taggedValue>
                    <UML:TaggedValue tag="containment" value="${link.src_containment || 'Unspecified'}"/>
                    <UML:TaggedValue tag="sourcestyle" value="${link.src_style || 'Union=0;Derived=0;AllowDuplicates=0;Owned=0;Navigable=Unspecified;'}"/>
                    <UML:TaggedValue tag="ea_end" value="source"/>
                  </UML:ModelElement.taggedValue>
                </UML:AssociationEnd>
                <UML:AssociationEnd visibility="${link.dst_visibility || 'public'}" 
                                    aggregation="${link.dst_aggregation || 'none'}" 
                                    multiplicity="${link.destino}" 
                                    isOrdered="${link.dst_isOrdered || 'false'}" 
                                    targetScope="${link.dst_targetScope || 'instance'}" 
                                    changeable="${link.dst_changeable || 'none'}" 
                                    isNavigable="${link.dst_isNavigable || 'false'}" 
                                    type="${to}">
                  <UML:ModelElement.taggedValue>
                    <UML:TaggedValue tag="containment" value="${link.dst_containment || 'Unspecified'}"/>
                    <UML:TaggedValue tag="deststyle" value="${link.dst_style || 'Union=0;Derived=0;AllowDuplicates=0;Owned=0;Navigable=Unspecified;'}"/>
                    <UML:TaggedValue tag="ea_end" value="target"/>
                  </UML:ModelElement.taggedValue>
                </UML:AssociationEnd>
              </UML:Association.connection>
            </UML:Association>
          `;
          break;

        case "Generalization":
          relacion = `
            <UML:Dependency xmi.id="${xmiId}" visibility="public" client="${from}" supplier="${to}">
              <UML:ModelElement.taggedValue>
                <UML:TaggedValue tag="style" value="3"/>
                <UML:TaggedValue tag="ea_type" value="Dependency"/>
                <UML:TaggedValue tag="direction" value="Source -> Destination"/>
                <UML:TaggedValue tag="linemode" value="3"/>
                <UML:TaggedValue tag="linecolor" value="-1"/>
                <UML:TaggedValue tag="linewidth" value="0"/>
                <UML:TaggedValue tag="seqno" value="0"/>
                <UML:TaggedValue tag="headStyle" value="0"/>
                <UML:TaggedValue tag="lineStyle" value="0"/>
                <UML:TaggedValue tag="ea_localid" value="${link.ea_localid || '0'}"/>
                <UML:TaggedValue tag="ea_sourceName" value="${link.ea_sourceName || 'Entity'}"/>
                <UML:TaggedValue tag="ea_targetName" value="${link.ea_targetName || 'Entity'}"/>
                <UML:TaggedValue tag="ea_sourceType" value="${link.ea_sourceType || 'Class'}"/>
                <UML:TaggedValue tag="ea_targetType" value="${link.ea_targetType || 'Class'}"/>
                <UML:TaggedValue tag="ea_sourceID" value="${from}"/>
                <UML:TaggedValue tag="ea_targetID" value="${to}"/>
                <UML:TaggedValue tag="src_visibility" value="${link.src_visibility || 'Public'}"/>
                <UML:TaggedValue tag="src_aggregation" value="${link.src_aggregation || '0'}"/>
                <UML:TaggedValue tag="src_isOrdered" value="${link.src_isOrdered || 'false'}"/>
                <UML:TaggedValue tag="src_targetScope" value="${link.src_targetScope || 'instance'}"/>
                <UML:TaggedValue tag="src_changeable" value="${link.src_changeable || 'none'}"/>
                <UML:TaggedValue tag="src_isNavigable" value="${link.src_isNavigable || 'false'}"/>
                <UML:TaggedValue tag="src_containment" value="${link.src_containment || 'Unspecified'}"/>
                <UML:TaggedValue tag="src_style" value="${link.src_style || 'Union=0;Derived=0;AllowDuplicates=0;Owned=0;Navigable=Non-Navigable;'}"/>
                <UML:TaggedValue tag="dst_visibility" value="${link.dst_visibility || 'Public'}"/>
                <UML:TaggedValue tag="dst_aggregation" value="${link.dst_aggregation || '0'}"/>
                <UML:TaggedValue tag="dst_isOrdered" value="${link.dst_isOrdered || 'false'}"/>
                <UML:TaggedValue tag="dst_targetScope" value="${link.dst_targetScope || 'instance'}"/>
                <UML:TaggedValue tag="dst_changeable" value="${link.dst_changeable || 'none'}"/>
                <UML:TaggedValue tag="dst_isNavigable" value="${link.dst_isNavigable || 'true'}"/>
                <UML:TaggedValue tag="dst_containment" value="${link.dst_containment || 'Unspecified'}"/>
                <UML:TaggedValue tag="dst_style" value="${link.dst_style || 'Union=0;Derived=0;AllowDuplicates=0;Owned=0;Navigable=Unspecified;'}"/>
                <UML:TaggedValue tag="virtualInheritance" value="${link.virtualInheritance || '0'}"/>
              </UML:ModelElement.taggedValue>
            </UML:Dependency>
          `;
          break;
        case "Agregation":
          relacion = `
          <UML:Association xmi.id="${xmiId}" visibility="public" isRoot="false" isLeaf="false" isAbstract="false">
            <UML:ModelElement.taggedValue>
              <UML:TaggedValue tag="style" value="3"/>
              <UML:TaggedValue tag="ea_type" value="Association"/>
              <UML:TaggedValue tag="direction" value="Unspecified"/>
              <UML:TaggedValue tag="linemode" value="3"/>
              <UML:TaggedValue tag="linecolor" value="-1"/>
              <UML:TaggedValue tag="linewidth" value="0"/>
              <UML:TaggedValue tag="seqno" value="0"/>
              <UML:TaggedValue tag="headStyle" value="0"/>
              <UML:TaggedValue tag="lineStyle" value="0"/>
              <UML:TaggedValue tag="ea_localid" value="${link.ea_localid || '0'}"/>
              <UML:TaggedValue tag="ea_sourceName" value="${link.ea_sourceName || 'Entity'}"/>
              <UML:TaggedValue tag="ea_targetName" value="${link.ea_targetName || 'Entity'}"/>
              <UML:TaggedValue tag="ea_sourceType" value="${link.ea_sourceType || 'Class'}"/>
              <UML:TaggedValue tag="ea_targetType" value="${link.ea_targetType || 'Class'}"/>
              <UML:TaggedValue tag="ea_sourceID" value="${from}"/>
              <UML:TaggedValue tag="ea_targetID" value="${to}"/>
              <UML:TaggedValue tag="virtualInheritance" value="${link.virtualInheritance || '0'}"/>
              <UML:TaggedValue tag="lb" value="${link.origen}"/>
              <UML:TaggedValue tag="rb" value="${link.destino}"/>
            </UML:ModelElement.taggedValue>
            <UML:Association.connection>
              <UML:AssociationEnd visibility="${link.src_visibility || 'public'}" 
                                  aggregation="none" 
                                  multiplicity="${link.origen}" 
                                  isOrdered="${link.src_isOrdered || 'false'}" 
                                  targetScope="${link.src_targetScope || 'instance'}" 
                                  changeable="${link.src_changeable || 'none'}" 
                                  isNavigable="${link.src_isNavigable || 'false'}" 
                                  type="${from}">
                <UML:ModelElement.taggedValue>
                  <UML:TaggedValue tag="containment" value="${link.src_containment || 'Unspecified'}"/>
                  <UML:TaggedValue tag="sourcestyle" value="${link.src_style || 'Union=0;Derived=0;AllowDuplicates=0;Owned=0;Navigable=Unspecified;'}"/>
                  <UML:TaggedValue tag="ea_end" value="source"/>
                </UML:ModelElement.taggedValue>
              </UML:AssociationEnd>
              <UML:AssociationEnd visibility="${link.dst_visibility || 'public'}" 
                                  aggregation="shared" 
                                  multiplicity="${link.destino}" 
                                  isOrdered="${link.dst_isOrdered || 'false'}" 
                                  targetScope="${link.dst_targetScope || 'instance'}" 
                                  changeable="${link.dst_changeable || 'none'}" 
                                  isNavigable="${link.dst_isNavigable || 'false'}" 
                                  type="${to}">
                <UML:ModelElement.taggedValue>
                  <UML:TaggedValue tag="containment" value="${link.dst_containment || 'Unspecified'}"/>
                  <UML:TaggedValue tag="deststyle" value="${link.dst_style || 'Union=0;Derived=0;AllowDuplicates=0;Owned=0;Navigable=Unspecified;'}"/>
                  <UML:TaggedValue tag="ea_end" value="target"/>
                </UML:ModelElement.taggedValue>
              </UML:AssociationEnd>
            </UML:Association.connection>
          </UML:Association>
        `;
          break;
        default:
          relacion = `
          <UML:Association xmi.id="${xmiId}" visibility="public" isRoot="false" isLeaf="false" isAbstract="false">
            <UML:ModelElement.taggedValue>
              <UML:TaggedValue tag="style" value="3"/>
              <UML:TaggedValue tag="ea_type" value="Association"/>
              <UML:TaggedValue tag="direction" value="Unspecified"/>
              <UML:TaggedValue tag="linemode" value="3"/>
              <UML:TaggedValue tag="linecolor" value="-1"/>
              <UML:TaggedValue tag="linewidth" value="0"/>
              <UML:TaggedValue tag="seqno" value="0"/>
              <UML:TaggedValue tag="headStyle" value="0"/>
              <UML:TaggedValue tag="lineStyle" value="0"/>
              <UML:TaggedValue tag="ea_localid" value="${link.ea_localid || '0'}"/>
              <UML:TaggedValue tag="ea_sourceName" value="${link.ea_sourceName || 'Entity'}"/>
              <UML:TaggedValue tag="ea_targetName" value="${link.ea_targetName || 'Entity'}"/>
              <UML:TaggedValue tag="ea_sourceType" value="${link.ea_sourceType || 'Class'}"/>
              <UML:TaggedValue tag="ea_targetType" value="${link.ea_targetType || 'Class'}"/>
              <UML:TaggedValue tag="ea_sourceID" value="${from}"/>
              <UML:TaggedValue tag="ea_targetID" value="${to}"/>
              <UML:TaggedValue tag="virtualInheritance" value="${link.virtualInheritance || '0'}"/>
              <UML:TaggedValue tag="lb" value="${link.origen}"/>
              <UML:TaggedValue tag="rb" value="${link.destino}"/>
            </UML:ModelElement.taggedValue>
            <UML:Association.connection>
              <UML:AssociationEnd visibility="${link.src_visibility || 'public'}" 
                                  aggregation="none" 
                                  multiplicity="${link.origen}" 
                                  isOrdered="${link.src_isOrdered || 'false'}" 
                                  targetScope="${link.src_targetScope || 'instance'}" 
                                  changeable="${link.src_changeable || 'none'}" 
                                  isNavigable="${link.src_isNavigable || 'false'}" 
                                  type="${from}">
                <UML:ModelElement.taggedValue>
                  <UML:TaggedValue tag="containment" value="${link.src_containment || 'Unspecified'}"/>
                  <UML:TaggedValue tag="sourcestyle" value="${link.src_style || 'Union=0;Derived=0;AllowDuplicates=0;Owned=0;Navigable=Unspecified;'}"/>
                  <UML:TaggedValue tag="ea_end" value="source"/>
                </UML:ModelElement.taggedValue>
              </UML:AssociationEnd>
              <UML:AssociationEnd visibility="${link.dst_visibility || 'public'}" 
                                  aggregation="composite" 
                                  multiplicity="${link.destino}" 
                                  isOrdered="${link.dst_isOrdered || 'false'}" 
                                  targetScope="${link.dst_targetScope || 'instance'}" 
                                  changeable="${link.dst_changeable || 'none'}" 
                                  isNavigable="${link.dst_isNavigable || 'false'}" 
                                  type="${to}">
                <UML:ModelElement.taggedValue>
                  <UML:TaggedValue tag="containment" value="${link.dst_containment || 'Unspecified'}"/>
                  <UML:TaggedValue tag="deststyle" value="${link.dst_style || 'Union=0;Derived=0;AllowDuplicates=0;Owned=0;Navigable=Unspecified;'}"/>
                  <UML:TaggedValue tag="ea_end" value="target"/>
                </UML:ModelElement.taggedValue>
              </UML:AssociationEnd>
            </UML:Association.connection>
          </UML:Association>
        `;
          break;
      }

      return relacion.trim();
    }

    // Construir el contenido XML para nodos y enlaces
    const nodesXML = nodeDataArray.map(nodeToXMI).join('\n');
    const linksXML = linkDataArray.map(linkToXMI).join('\n');

    // Obtener el timestamp en formato YYYY-MM-DD HH:MM:SS
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    // Generar IDs únicos para Model, Package y Diagram
    const modelId = 'MX_EAID_' + uuidv4().toUpperCase();
    const packageId = 'EAPK_' + uuidv4().toUpperCase();
    const diagramId = 'EAID_DIAGRAM_' + uuidv4().toUpperCase();

    // Construcción completa del XML
    const xmiContent = `<?xml version="1.0" encoding="UTF-16" standalone="no"?>
  <XMI xmi.version="1.1" xmlns:UML="omg.org/UML1.3" timestamp="${timestamp}">
    <XMI.header>
      <XMI.documentation>
        <XMI.exporter>Enterprise Architect</XMI.exporter>
        <XMI.exporterVersion>2.5</XMI.exporterVersion>
        <XMI.exporterID>1628</XMI.exporterID>
      </XMI.documentation>
    </XMI.header>
    <XMI.content>
      <UML:Model name="GoJS Model" xmi.id="${modelId}">
        <UML:ModelElement.taggedValue>
          <UML:TaggedValue tag="created_date" value="${timestamp}"/>
          <UML:TaggedValue tag="modified_date" value="${timestamp}"/>
        </UML:ModelElement.taggedValue>
        <UML:Namespace.ownedElement>
          <UML:Package name="Example Class Diagram" xmi.id="${packageId}">
            <UML:ModelElement.taggedValue>
              <UML:TaggedValue tag="created_date" value="${timestamp}"/>
              <UML:TaggedValue tag="modified_date" value="${timestamp}"/>
            </UML:ModelElement.taggedValue>
            <UML:Namespace.ownedElement>
              ${nodesXML}
              ${linksXML}
            </UML:Namespace.ownedElement>
          </UML:Package>
        </UML:Namespace.ownedElement>
      </UML:Model>
      <UML:Diagram name="Example Class Diagram" xmi.id="${diagramId}" diagramType="ClassDiagram" owner="${packageId}" toolName="Enterprise Architect 2.5">
        <UML:ModelElement.taggedValue>
          <UML:TaggedValue tag="created_date" value="${timestamp}"/>
          <UML:TaggedValue tag="modified_date" value="${timestamp}"/>
        </UML:ModelElement.taggedValue>
        <UML:Diagram.element>
          ${nodeDataArray.map((node: any) => `
            <UML:DiagramElement geometry="Left=${node.left || 0};Top=${node.top || 0};Right=${node.right || 0};Bottom=${node.bottom || 0};" subject="${node.key || ''}" seqno="${node.seqno || '0'}" style="DUID=${node.style || 'default'};"/>
          `).join('')}
          ${linkDataArray.map((link: any) => `
            <UML:DiagramElement geometry="SX=${link.sx || 0};SY=${link.sy || 0};EX=${link.ex || 0};EY=${link.ey || 0};EDGE=${link.edge || 2};" subject="${link.key || ''}" seqno="${link.seqno || '0'}" style="${link.style || 'default'};"/>
          `).join('')}
        </UML:Diagram.element>
      </UML:Diagram>
    </XMI.content>
    <XMI.difference/>
    <XMI.extensions xmi.extender="Enterprise Architect 2.5">
      <EAModel.paramSub/>
    </XMI.extensions>
  </XMI>
  `;

    // Guardar el archivo XML
    const blob = new Blob([xmiContent], { type: 'application/xml' });
    console.log(xmiContent); // Para verificar el contenido generado
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'diagram.xmi';
    a.click();
    URL.revokeObjectURL(url);
  }
  onImportClick(): void {
    this.importFileInput.nativeElement.click();
  }

  /**
   * Función que se ejecuta cuando se selecciona un archivo
   */
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      this.importFromXML(file);
    }
  }
  importFromXML(file: File): void {
    if (!this.myDiagram) {
      console.error('Diagrama no inicializado.');
      return;
    }

    const reader = new FileReader();

    reader.onload = (event) => {
      const xmlContent = event.target?.result as string;
      if (!xmlContent) {
        console.error('Contenido del archivo vacío.');
        return;
      }

      try {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlContent, 'application/xml');

        // Verificar si hubo errores en el parseo
        const parserError = xmlDoc.getElementsByTagName('parsererror');
        if (parserError.length > 0) {
          console.error('Error al parsear el XML:', parserError[0].textContent);
          return;
        }

        // Extraer nodos UML:Class
        const classElements = xmlDoc.getElementsByTagName('UML:Class');
        const nodeDataArray: any[] = [];

        for (let i = 1; i < classElements.length; i++) {
          const classElem = classElements[i];
          const name = classElem.getAttribute('name') || '';
          const xmiId = classElem.getAttribute('xmi.id') || uuidv4().toUpperCase();
          const visibility = classElem.getAttribute('visibility') || 'public';
          // Extraer tagged values
          const modelElementTaggedValue = classElem.getElementsByTagName('UML:ModelElement.taggedValue')[0];
          const taggedValuesObject = this.getTaggedValues(modelElementTaggedValue);
          const ea_localid = taggedValuesObject['ea_localid']
          // Extraer atributos y métodos
          const attributes = this.extractAttributes(classElem);
          const methods = this.extractMethods(classElem);
          // Agregar al nodeDataArray
          nodeDataArray.push({
            key: xmiId,
            name,
            bloqueado: false,
            visibility,
            ea_localid,
            properties: attributes,
            methods: methods,
            left: 0,
            top: 0,
            right: 0,
            bottom: 0,
            style: 'default',
            seqno: '0'
          });
        }
        // Extraer enlaces UML:Association y UML:Dependency
        const associationElements = xmlDoc.getElementsByTagName('UML:Association');
        const dependencyElements = xmlDoc.getElementsByTagName('UML:Dependency');
        const linkDataArray: any[] = [];

        // Procesar UML:Association
        for (let i = 0; i < associationElements.length; i++) {
          const assocElem = associationElements[i];
          const xmiId = assocElem.getAttribute('xmi.id') || uuidv4().toUpperCase();
          const name = assocElem.getAttribute('name') || 'text'
          // Obtener tagged values
          const taggedValues = this.getTaggedValues(assocElem);
          const ea_localid = taggedValues['ea_localid'] || '0';
          const ea_sourceName = taggedValues['ea_sourceName'] || 'Entity';
          const ea_targetName = taggedValues['ea_targetName'] || 'Entity';
          const ea_sourceType = taggedValues['ea_sourceType'] || 'Class';
          const ea_targetType = taggedValues['ea_targetType'] || 'Class';
          const virtualInheritance = taggedValues['virtualInheritance'] || '0';
          const origen = taggedValues['lb'] || '1';
          const destino = taggedValues['rb'] || '1';

          // Obtener las conexiones
          const connections = assocElem.getElementsByTagName('UML:Association.connection');
          if (connections.length > 0) {
            const connection = connections[0];
            const ends = connection.getElementsByTagName('UML:AssociationEnd');
            if (ends.length === 2) {
              const sourceEnd = ends[0];
              const targetEnd = ends[1];

              // Obtener detalles del source end
              const src_visibility = sourceEnd.getAttribute('visibility') || 'public';
              const src_aggregation = sourceEnd.getAttribute('aggregation') || 'none';
              const src_isOrdered = sourceEnd.getAttribute('isOrdered') || 'false';
              const src_targetScope = sourceEnd.getAttribute('targetScope') || 'instance';
              const src_changeable = sourceEnd.getAttribute('changeable') || 'none';
              const src_isNavigable = sourceEnd.getAttribute('isNavigable') || 'false';
              const src_containment = this.getTaggedValues(sourceEnd)['containment'] || 'Unspecified';
              const src_style = this.getTaggedValues(sourceEnd)['sourcestyle'] || 'default';

              // Obtener detalles del target end
              const dst_visibility = targetEnd.getAttribute('visibility') || 'public';
              const dst_aggregation = targetEnd.getAttribute('aggregation') || 'none';
              const dst_isOrdered = targetEnd.getAttribute('isOrdered') || 'false';
              const dst_targetScope = targetEnd.getAttribute('targetScope') || 'instance';
              const dst_changeable = targetEnd.getAttribute('changeable') || 'none';
              const dst_isNavigable = targetEnd.getAttribute('isNavigable') || 'false';
              const dst_containment = this.getTaggedValues(targetEnd)['containment'] || 'Unspecified';
              const dst_style = this.getTaggedValues(targetEnd)['deststyle'] || 'default';

              // Determinar el tipo de relación
              let category = 'Association';
              if (assocElem.tagName === 'UML:Dependency') {
                category = 'Generalization';
              } else {
                console.log(src_aggregation, ",", dst_aggregation)
                if (src_aggregation != dst_aggregation) {
                  if (dst_aggregation == "shared") {
                    category = "Agregation"
                  } else {
                    category = "Composition"
                  }
                }
              }

              // Agregar al linkDataArray
              linkDataArray.push({
                key: xmiId,
                bloqueado: false,
                from: sourceEnd.getAttribute('type') || '',
                to: targetEnd.getAttribute('type') || '',
                category: category,
                ea_localid,
                ea_sourceName,
                ea_targetName,
                ea_sourceType,
                ea_targetType,
                virtualInheritance,
                text: name,
                origen,
                destino,
                src_visibility,
                src_aggregation,
                src_isOrdered,
                src_targetScope,
                src_changeable,
                src_isNavigable,
                src_containment,
                src_style,
                dst_visibility,
                dst_aggregation,
                dst_isOrdered,
                dst_targetScope,
                dst_changeable,
                dst_isNavigable,
                dst_containment,
                dst_style,
                sx: 0, // Puedes ajustar según la posición real
                sy: 0,
                ex: 0,
                ey: 0,
                edge: 2, // Tipo de línea, ajustar según sea necesario
                style: 'default',
                seqno: '0'
              });
            }
          }
        }

        // Opcional: Procesar UML:Dependency de manera similar si es necesario
        for (let i = 0; i < dependencyElements.length; i++) {
          const depElem = dependencyElements[i];
          const xmiId = depElem.getAttribute('xmi.id') || uuidv4().toUpperCase();
          // Obtener tagged values
          const taggedValues = this.getTaggedValues(depElem);
          const ea_localid = taggedValues['ea_localid'] || '0';
          const ea_sourceName = taggedValues['ea_sourceName'] || 'Entity';
          const ea_targetName = taggedValues['ea_targetName'] || 'Entity';
          const src_visibility = taggedValues['src_visibility'] || 'public';
          const dst_visibility = taggedValues['dst_visibility'] || 'public';

          // Obtener los IDs de las entidades fuente y destino
          const sourceId = taggedValues['ea_sourceID'] || '';
          const targetId = taggedValues['ea_targetID'] || '';
          const from = this.buscarKey(sourceId, nodeDataArray);
          const to = this.buscarKey(targetId, nodeDataArray);
          // Agregar al linkDataArray
          linkDataArray.push({
            key: xmiId,
            bloqueado: false,
            from: from,
            to: to,
            category: 'Generalization',
            ea_localid,
            ea_sourceName,
            ea_targetName,
            src_visibility,
            dst_visibility,
            // Aquí puedes añadir más propiedades según sea necesario
            sx: 0, // Ajusta según la posición real
            sy: 0,
            ex: 0,
            ey: 0,
            edge: 2, // Tipo de línea, ajustar según sea necesario
            style: 'default',
            seqno: '0'
          });
        }
        if (!this.myDiagram) return
        // Configurar el modelo de GoJS
        this.myDiagram.model = new go.GraphLinksModel(nodeDataArray, linkDataArray);

        console.log('Diagrama importado exitosamente.');
      } catch (error) {
        console.error('Error al importar el XML:', error);
      }
    };

    reader.onerror = (event) => {
      console.error('Error al leer el archivo:', event);
    };

    reader.readAsText(file);

  }

  private getTaggedValues(element: Element): { [key: string]: string } {
    const taggedValues = element.getElementsByTagName('UML:TaggedValue');
    const taggedValuesObject: any = {}
    for (let j = 0; j < taggedValues.length; j++) {
      const tag = taggedValues[j].getAttribute('tag');
      const value = taggedValues[j].getAttribute('value');
      if (tag)
        taggedValuesObject[tag] = value;
    }
    return taggedValuesObject;
  }

  private extractAttributes(classElem: Element): any[] {
    const attributes: any[] = [];
    const attributeElems = classElem.getElementsByTagName('UML:Attribute');
    for (let i = 0; i < attributeElems.length; i++) {
      const attr = attributeElems[i];
      const name = attr.getAttribute('name') || '';
      const changeable = attr.getAttribute('changeable') || 'none';
      const visibility = attr.getAttribute('visibility') || 'public';
      const ownerScope = attr.getAttribute('ownerScope') || 'instance';
      const targetScope = attr.getAttribute('targetScope') || 'instance';

      const taggedValues = this.getTaggedValues(attr);
      const type = taggedValues['type'] || 'int';
      const containment = taggedValues['containment'] || 'Not Specified';
      const ordered = taggedValues['ordered'] || '0';
      const staticVal = taggedValues['static'] || '0';
      const collection = taggedValues['collection'] || 'false';
      const position = taggedValues['position'] || '0';
      const lowerBound = taggedValues['lowerBound'] || '1';
      const upperBound = taggedValues['upperBound'] || '1';
      const duplicates = taggedValues['duplicates'] || '0';
      const guid = taggedValues['ea_guid'] || '';
      const localid = taggedValues['ea_localid'] || '';
      const styleex = taggedValues['styleex'] || 'volatile=0;';

      // Obtener el tipo de dato (puede necesitar más procesamiento)
      const typeId = attr.getElementsByTagName('UML:Classifier')[0]?.getAttribute('xmi.idref') || '';

      attributes.push({
        name,
        changeable,
        visibility,
        ownerScope,
        targetScope,
        type,
        containment,
        ordered,
        static: staticVal,
        collection,
        position,
        lowerBound,
        upperBound,
        duplicates,
        guid,
        localid,
        styleex,
        typeId
      });
    }
    return attributes;
  }


  private extractMethods(classElem: Element): any[] {
    const methods: any[] = [];
    const operationElems = classElem.getElementsByTagName('UML:Operation');
    for (let i = 0; i < operationElems.length; i++) {
      const op = operationElems[i];
      const name = op.getAttribute('name') || '';
      const visibility = op.getAttribute('visibility') || 'public';
      // Extraer parámetros
      const parameters: any[] = [];
      const parameterElems = op.getElementsByTagName('UML:Parameter');
      for (let j = 1; j < parameterElems.length; j++) {
        const param = parameterElems[j];
        const name = param.getAttribute('name');
        const visibilityParam = param.getAttribute('visibility') || 'public';
        const paramTaggedValues = this.getTaggedValues(param);
        const type = paramTaggedValues['type'] || 'string';
        const constParam = paramTaggedValues['const'] || 'false';
        const typeId = param.getElementsByTagName('UML:Classifier')[0]?.getAttribute('xmi.idref') || '';
        parameters.push({
          name: name,
          visibility: visibilityParam,
          type: type,
          const: constParam,
          typeId
        });
      }

      methods.push({
        name,
        parameters,
        visibility: visibility
      });
    }
    return methods;
  }
  private buscarKey(localidad: string, nodeDataArray: any) {
    for (let index = 0; index < nodeDataArray.length; index++) {
      const node = nodeDataArray[index];
      if (node.ea_localid == localidad) {
        return node.key;
      }
    }
    return "";
  }
  private updateNodeData(data: any, bloqueado: boolean): void {
    if (this.myDiagram) {
      // Inicia una transacción para realizar los cambios
      this.myDiagram.startTransaction("actualizar datos del nodo");
      console.log("data para actualizar:", data)
      // Buscar el nodo por su key
      const nodeData = this.myDiagram.model.findNodeDataForKey(data.key);
      console.log("nodeData para actualizar:", nodeData)
      if (nodeData) {
        // Usamos model.setDataProperty para actualizar cada propiedad de forma segura
        this.myDiagram.model.setDataProperty(nodeData, "name", data.name);
        this.myDiagram.model.setDataProperty(nodeData, "bloqueado", bloqueado);
        this.myDiagram.model.setDataProperty(nodeData, "properties", data.properties);
        this.myDiagram.model.setDataProperty(nodeData, "methods", data.methods);
        this.myDiagram.model.setDataProperty(nodeData, "color", data.color);

        console.log("nodeData actualizada:", nodeData)
      } else {
        console.log(`No se encontró el nodo con key ${data.key}`);
      }
      // Finaliza la transacción
      this.myDiagram.commitTransaction("actualizar datos del nodo");
    }
  }
  private findAndSaveLinkDataForKey(data: any, bloqueado: boolean) {
    if (!this.myDiagram) return;

    // Iniciar transacción
    //this.myDiagram.model.startTransaction("seCardinalidad");
    let links = [{}]
    // Iterar sobre los enlaces en linkDataArray
    for (let index = 1; index < this.linkDataArray.length; index++) {
      const enlace = JSON.parse(JSON.stringify(this.linkDataArray[index])); // No es necesario clonar el objeto con JSON

      if (enlace['key'] === data.key) {
        console.log("Enlace encontrado:", enlace);
        console.log("Nuevo texto origen:", data.origen);
        this.myDiagram.model.startTransaction("seCardinalidad");
        // Actualizar las propiedades en el modelo del diagrama
        this.myDiagram.model.setDataProperty(enlace, "origen", data.origen);
        this.myDiagram.model.setDataProperty(enlace, "destino", data.destino);
        this.myDiagram.model.setDataProperty(enlace, "text", data.text);
        this.myDiagram.model.setDataProperty(enlace, "bloqueado", bloqueado);
        this.myDiagram.model.commitTransaction("seCardinalidad");
        console.log("enlace actualizado:", enlace)
      }
      links.push(enlace)
    }
    console.log("links actualizado:", links)
    this.linkDataArray = links;
    console.log("link data array actualizado:", this.linkDataArray)
    this.myDiagram.model = new go.GraphLinksModel(this.myDiagram.model.nodeDataArray, this.linkDataArray);
  }

  private generateUniqueKeyForLink(): any {
    return Date.now();
  }
  volver(): void {
    this.route.navigate(['pizarra/index'])
  }
  guardar(): void {
    const jsonEntity = JSON.stringify(this.myDiagram?.model.nodeDataArray)
    const jsonLink = JSON.stringify(this.linkDataArray)
    console.log("se guardo entidades:", jsonEntity)
    console.log("se guardo links:", jsonLink)
    this.pizarraService.save(this.id, jsonEntity, jsonLink).subscribe({
      error: (error) => {
        this.toastr.error('Hubo un problema al crear el registro', 'Error');
      },
      complete: () => {
        this.toastr.success('Bien!', 'Success');
      }
    })
  }
  generarJPA(): void {
    if (!this.myDiagram) return
    const nodeDataArray = this.myDiagram.model.nodeDataArray;
    for (let index = 0; index < nodeDataArray.length; index++) {
      const entity = nodeDataArray[index];
      let classStr = `import jakarta.persistence.*;
                      \n import lombok.AllArgsConstructor;
                      \n import lombok.Builder;
                      \n import lombok.Data;
                      \n import lombok.NoArgsConstructor;
                      \n\n@jakarta.persistence.Entity
                      \n@Table(name = "${entity['name'].toLowerCase()}s")
                      \n@Data
                      \n@Builder
                      \n@NoArgsConstructor 
                      \n@AllArgsConstructor
                      \n public class ${entity['name']} {\n`;
      const properties = entity['properties'];
      //se sobre entiende que el primer atributo es una llave primaria numerica 
      for (let i = 0; i < properties.length; i++) {
        const atributo = properties[i];
        if (i == 0) {
          const type = atributo.type;
          if (type == "Integer" || type == "int" || type == "long" || type == "Long") {
            classStr += `@Id
               \n@GeneratedValue(strategy = GenerationType.IDENTITY)
              \n${atributo.type} ${atributo.name};\n`
          }
        } else {
          classStr += `  ${atributo.type} ${atributo.name};\n`
        }
      }
      const linkData = this.buscarLinksDondelaEntidadEste(entity)
      console.log("entidad:", entity)
      const key = entity['key']
      console.log("linkData :", linkData)
      for (let j = 0; j < linkData.length; j++) {
        const link = linkData[j];
        console.log("link:", link)
        const nameEntity = this.findNameNodeForKey(link.to)
        if (key == link.from) {
          console.log("key y link.from son iguales")
          console.log("link.destino:", link.destino)
          if (link.destino == '1' || link.destino == '1..1') {
            console.log("el destino es 1 o 1..1")
            if (link.origen == '0..1' || link.origen == '1..1') {
              classStr += `  @OneToOne
              \n @JoinColumn(name = "${nameEntity}_id", foreignKey = @ForeignKey(name = "FK_${entity['name']}_${nameEntity}"))
              \n ${nameEntity} ${nameEntity.toLowerCase()};`
            } else {
              classStr += `  @ManyToOne
                        \n @JoinColumn(name = "${nameEntity}_id", foreignKey = @ForeignKey(name = "FK_${entity['name']}_${nameEntity}"))
                        \n ${nameEntity} ${nameEntity.toLowerCase()};\n `
            }
          } else {
            classStr += `  @OneToMany
            \n @OneToMany(mappedBy = "${entity['name'].toLowerCase()}")
            \n     private Set<${nameEntity}> ${nameEntity.toLocaleLowerCase()}s;\n `
          }
        } else {
          console.log("key y link.to son iguales")
          console.log("link.origen:", link.origen)
          if (link.origen == '1' || link.origen == '1..1') {
            console.log("el origem es 1 o 1..1")

            const nameEntity = this.findNameNodeForKey(link.from)
            classStr += `  @ManyToOne
                        \n @JoinColumn(name = "${nameEntity}_id", foreignKey = @ForeignKey(name = "FK_${entity['name']}_${nameEntity}"))
                        \n ${nameEntity} ${nameEntity.toLowerCase()} \n`
          } else {
            classStr += `  @OneToMany
            \n @OneToMany(mappedBy = "${entity['name'].toLowerCase()}")
            \n     private Set<${nameEntity}> ${nameEntity.toLocaleLowerCase()}s;\n `
          }
        }
      }
      classStr += `}`
      console.log(classStr)
      this.generarTxtYDescargar(classStr, entity['name'])
      if (properties.length > 0) {
        const namePrimerAtributo = properties[0].name;
        const typePrimerAtributo = properties[0].type;
        console.log("generando repositorio....")
        //se sobre entiende que el primer ATRIBUTO de la entidad es la llave primaria
        const tipoDelPrimerAtributoComoLlavePrimaria = properties[0].type
        console.log("tipo de dato:", tipoDelPrimerAtributoComoLlavePrimaria)
        const repositorioClass = this.generarRepositorio(entity['name'], tipoDelPrimerAtributoComoLlavePrimaria)
        const nameClass = `${entity['name']}Repositorio`
        this.generarTxtYDescargar(repositorioClass, nameClass)
        console.log("repositorio:", repositorioClass)
        const dtoClass = this.generarDTO(entity['name'], properties)
        console.log("dto:", dtoClass)
        const nameClassdto = `${entity['name']}DTO`
        this.generarTxtYDescargar(dtoClass, nameClassdto)
        const servicioClass = this.generarServicio(entity['name'], properties)
        console.log("servicio:", servicioClass)
        const nameClassServicio = `${entity['name']}Servicio`
        this.generarTxtYDescargar(servicioClass, nameClassServicio)
        const controllerClass = this.generateController(entity['name'], typePrimerAtributo, namePrimerAtributo,)
        console.log("controlador:", controllerClass)
        const nameClassController = `${entity['name']}Controller`
        this.generarTxtYDescargar(controllerClass, nameClassController)
      }
      console.log("-------------------------------")
    }

  }
  private findNameNodeForKey(key: any): string {
    if (!this.myDiagram) return ""
    const nodeData = this.myDiagram.model.nodeDataArray
    for (let index = 0; index < nodeData.length; index++) {
      const entidad = nodeData[index];
      if (entidad['key'] == key) {
        return entidad['name']
      }
    }
    return "";
  }

  private generarTxtYDescargar(entityJpa: string, name: string): void {
    const fileName = `${name}.txt`;
    const blob = new Blob([entityJpa], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    console.log(`Clase ${name} descargada como ${fileName}`);
  }
  private buscarLinksDondelaEntidadEste(Entity: go.ObjectData) {
    console.log("linkDataArray:", this.linkDataArray)
    let linkDataArrayDondeLaEntidadEsteEnElFrom = [];
    const key = Entity['key']
    console.log("buscando para key:", key)
    for (let index = 1; index < this.linkDataArray.length; index++) {
      const enlace = JSON.parse(JSON.stringify(this.linkDataArray[index]));
      console.log("en este enlace:", enlace)
      let from = enlace.from;
      let to = enlace.to;
      console.log("con from:", from)
      if (from == key || to == key) {
        console.log("encontrado :", enlace)
        linkDataArrayDondeLaEntidadEsteEnElFrom.push(enlace)
      }
    }
    console.log("Links encontrados para la entidad :", linkDataArrayDondeLaEntidadEsteEnElFrom);
    return linkDataArrayDondeLaEntidadEsteEnElFrom;
  }
  private generarRepositorio(entityName: any, tipoLlavePrimaria: any): string {

    let repositorioClass = `import org.springframework.data.jpa.repository.JpaRepository;
                          \nimport org.springframework.stereotype.Repository;
                          \n\n@Repository
                          \npublic interface ${entityName}Repositorio extends JpaRepository<${entityName},${tipoLlavePrimaria}> {
                          \n\n}`
    return repositorioClass;
  }
  private generarDTO(nameEntity: any, propiedades: any): string {
    let dtoClass = `import lombok.Builder;
                    \nimport lombok.Data;
                    \n\n@Builder
                    \n@Data
                    \n\npublic class ${nameEntity}DTO { \n\n                  
                    `;
    for (let index = 0; index < propiedades.length; index++) {
      const atributo = propiedades[index];
      dtoClass += `  private ${atributo.type} ${atributo.name};\n\n`
    }
    dtoClass += `} `
    return dtoClass
  }
  //se genera los servicios de crear , editar , eliminar y actualizar
  private generarServicio(nameEntity: string, atributos: any[]): string {
    let classService = `import lombok.RequiredArgsConstructor;
                        \nimport org.springframework.stereotype.Service;
                        \nimport java.util.List;
                        \nimport java.util.Optional;
                        \nimport java.util.ArrayList;
                        \n\n@RequiredArgsConstructor
                        \n@Service
                        \n\npublic class ${nameEntity}Servicio {\n\n
                        private final ${nameEntity}Repositorio ${nameEntity.toLowerCase()}Repositorio;\n`;

    // Método create
    classService += `\npublic ${nameEntity}DTO create(${nameEntity} ${nameEntity.toLowerCase()}) {
                     \n   ${nameEntity} entity1 = ${nameEntity.toLowerCase()}Repositorio.save(${nameEntity.toLowerCase()});`;

    classService += `\n   ${nameEntity}DTO dto = ${nameEntity}DTO.builder()`;
    for (let atributo of atributos) {
      let primeraLetraMayuscula = atributo.name.charAt(0).toUpperCase() + atributo.name.slice(1);
      classService += `\n       .${atributo.name}(entity1.get${primeraLetraMayuscula}())`;
    }
    classService += `\n       .build();\n\n   return dto;\n}`;

    // Método listar (getAll)
    classService += `\npublic List<${nameEntity}DTO> getAll() {
                     \n   List<${nameEntity}> lista = ${nameEntity.toLowerCase()}Repositorio.findAll();
                     \n   List<${nameEntity}DTO> listaDto = new ArrayList<>();`;

    classService += `\n   for (${nameEntity} entity1 : lista) { 
                         \n       ${nameEntity}DTO dto = ${nameEntity}DTO.builder()`;
    for (let atributo of atributos) {
      let primeraLetraMayuscula = atributo.name.charAt(0).toUpperCase() + atributo.name.slice(1);
      classService += `\n           .${atributo.name}(entity1.get${primeraLetraMayuscula}())`;
    }
    classService += `\n           .build();
                     \n       listaDto.add(dto);
                     \n   }\n\n   return listaDto;\n}`;

    // Método update
    const typeDelPrimerAtributo = atributos[0].type;
    const nameDelPrimerAtributo = atributos[0].name;
    classService += `\npublic ${nameEntity}DTO update(${nameEntity} ${nameEntity.toLowerCase()}, ${typeDelPrimerAtributo} ${nameDelPrimerAtributo}) {
                         \n   Optional<${nameEntity}> optionalEntity = ${nameEntity.toLowerCase()}Repositorio.findById(${nameDelPrimerAtributo});
                         \n   if (optionalEntity.isPresent()) {
                         \n       ${nameEntity} entityToUpdate = optionalEntity.get();
                         \n       ${nameEntity} entity1 = ${nameEntity.toLowerCase()}Repositorio.save(entityToUpdate);
                         \n       ${nameEntity}DTO dto = ${nameEntity}DTO.builder()`;

    for (let atributo of atributos) {
      let primeraLetraMayuscula = atributo.name.charAt(0).toUpperCase() + atributo.name.slice(1);
      classService += `\n           .${atributo.name}(entity1.get${primeraLetraMayuscula}())`;
    }
    classService += `\n           .build();
                     \n       return dto;
                     \n   } else {
                         \n       throw new RuntimeException("${nameEntity} not found with id: " + ${nameDelPrimerAtributo});
                     \n   }\n}`;

    // Método delete
    classService += `\npublic void delete(${typeDelPrimerAtributo} ${nameDelPrimerAtributo}) {
                         \n   if (${nameEntity.toLowerCase()}Repositorio.existsById(${nameDelPrimerAtributo})) {
                         \n       ${nameEntity.toLowerCase()}Repositorio.deleteById(${nameDelPrimerAtributo});
                         \n   } else {
                         \n       throw new RuntimeException("${nameEntity} not found with id: " + ${nameDelPrimerAtributo});
                         \n   }\n}`;

    classService += `\n}`;
    return classService;
  }


  private generateController(nameEntity: string, typePrimerAtributo: string, namePrimerAtributo: string): string {
    let nameEntityLower = nameEntity.toLowerCase();

    let classController = `import lombok.RequiredArgsConstructor;
                         \nimport org.springframework.http.ResponseEntity;
                         \nimport org.springframework.web.bind.annotation.*;
                         \nimport java.util.List;
                         \n\n@RequiredArgsConstructor
                         \n@RestController
                         \n@RequestMapping("/${nameEntityLower}s")
                         \npublic class ${nameEntity}Controller {\n\n
                         private final ${nameEntity}Servicio ${nameEntityLower}Servicio;\n\n`;

    // Método GET para obtener todas las entidades
    classController += `@GetMapping
                      \npublic ResponseEntity<List<${nameEntity}DTO>> getAll() {
                      \n    List<${nameEntity}DTO> ${nameEntityLower}s = ${nameEntityLower}Servicio.getAll();
                      \n    return ResponseEntity.ok(${nameEntityLower}s);
                      \n}\n\n`;

    // Método GET para obtener una entidad por ID
    classController += `@GetMapping("/{id}")
                      \npublic ResponseEntity<${nameEntity}DTO> getById(@PathVariable ${typePrimerAtributo} ${namePrimerAtributo}) {
                      \n    ${nameEntity}DTO ${nameEntityLower} = ${nameEntityLower}Servicio.getById(${namePrimerAtributo});
                      \n    return ResponseEntity.ok(${nameEntityLower});
                      \n}\n\n`;

    // Método POST para crear una entidad
    classController += `@PostMapping
                      \npublic ResponseEntity<${nameEntity}DTO> create(@RequestBody ${nameEntity} ${nameEntityLower}) {
                      \n    ${nameEntity}DTO nuevo${nameEntity} = ${nameEntityLower}Servicio.create(${nameEntityLower});
                      \n    return ResponseEntity.ok(nuevo${nameEntity});
                      \n}\n\n`;

    // Método PUT para actualizar una entidad
    classController += `@PutMapping("/{id}")
                      \npublic ResponseEntity<${nameEntity}DTO> update(@RequestBody ${nameEntity} ${nameEntityLower}, @PathVariable ${typePrimerAtributo} ${namePrimerAtributo}) {
                      \n    ${nameEntity}DTO ${nameEntityLower}Actualizado = ${nameEntityLower}Servicio.update(${nameEntityLower}, ${namePrimerAtributo});
                      \n    return ResponseEntity.ok(${nameEntityLower}Actualizado);
                      \n}\n\n`;

    // Método DELETE para eliminar una entidad
    classController += `@DeleteMapping("/{id}")
                      \npublic ResponseEntity<Void> delete(@PathVariable ${typePrimerAtributo} ${namePrimerAtributo}) {
                      \n    ${nameEntityLower}Servicio.delete(${namePrimerAtributo});
                      \n    return ResponseEntity.noContent().build();
                      \n}\n\n`;

    // Cierre de la clase
    classController += `}`;

    return classController;
  }


  private isNumeric(type: any): boolean {
    if (type == "Integer" || type == "int" || type == "long" || type == "long") {
      return true;
    }
    return false;
  }
}

